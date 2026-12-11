const request = require("supertest"),
  db = require("../src/config/db"),
  app = require("../src/app"),
  api = request(app),
  ai = require("../src/services/ollama"),
  cache = require("../src/services/cache"),
  { Ticket, Log } = require("../src/models");
const name = "support_test_" + require("crypto").randomBytes(8).toString("hex");
const input = {
  customerName: "Test Buyer",
  customerEmail: "buyer@example.com",
  subject: "Missing delivery",
  description: "Where is my order?",
  priority: "High",
  category: "Shipping",
};
let url, id, faq;
jest.setTimeout(20000);
beforeAll(async () => {
  jest
    .spyOn(ai, "models")
    .mockResolvedValue(["qwen2.5:3b", "nomic-embed-text:latest"]);
  jest
    .spyOn(ai, "embed")
    .mockImplementation(async (rows) => rows.map(() => [1, 0]));
  jest.spyOn(ai, "chat").mockResolvedValue("Test draft");
  await db.connect(name);
});
afterAll(async () => {
  try {
    if (
      db.mongo.connection.name === name &&
      /^support_test_[a-f0-9]{16}$/.test(name)
    )
      await db.mongo.connection.db.dropDatabase();
  } finally {
    await db.close();
  }
});
test("health pings Mongo", async () =>
  expect((await api.get("/api/health").expect(200)).body.mongodb).toBe(true));
test("create ticket", async () => {
  const { body } = await api.post("/api/tickets").send(input).expect(201);
  id = body.ticketId;
  url = "/api/tickets/" + id;
  expect(body.status).toBe("Open");
});
test("reject invalid email", () =>
  api
    .post("/api/tickets")
    .send({ ...input, customerEmail: "bad" })
    .expect(400));
test("list", async () =>
  expect((await api.get("/api/tickets")).body.total).toBe(1));
test("detail", async () =>
  expect((await api.get(url).expect(200)).body.subject).toBe(input.subject));
test("real Redis SET GET TTL and invalidation", async () => {
  const key = cache.key("ticket:" + id);
  await api.get(url).expect(200);
  expect(JSON.parse(await db.redis.get(key)).ticketId).toBe(id);
  expect(await db.redis.ttl(key)).toBeGreaterThan(0);
  await api.patch(url).send({ priority: "Urgent" }).expect(200);
  expect(await db.redis.get(key)).toBeNull();
});
test("status persisted in Mongo", async () => {
  await api.patch(url).send({ status: "Resolved" }).expect(200);
  expect((await Ticket.findOne({ ticketId: id })).resolvedAt).toBeTruthy();
});
test("search", async () =>
  expect(
    (await api.get("/api/tickets?search=missing")).body.items[0].ticketId,
  ).toBe(id));
test("filter excludes mismatched status", async () =>
  expect((await api.get("/api/tickets?status=Open")).body.total).toBe(0));
test("add message", async () => {
  await api
    .post(url + "/messages")
    .send({ message: "Checking" })
    .expect(201);
  expect((await api.get(url + "/messages")).body[0].message).toBe("Checking");
});
test("create FAQ and embed", async () => {
  const { body } = await api
    .post("/api/faqs")
    .send({
      category: "Shipping",
      question: "Track order?",
      answer: "Open orders",
    })
    .expect(201);
  faq = body._id;
  expect(body.embeddingModel).toBeTruthy();
});
test("list FAQs without vectors", async () => {
  const { body } = await api.get("/api/faqs").expect(200);
  expect(body[0]._id).toBe(faq);
  expect(body[0].embedding).toBeUndefined();
});
const ask = () => api.post("/api/ai/ask").send({ query: "Where is it?" });
test("AI contract and log", async () => {
  const { body } = await ask().expect(200);
  expect(body).toMatchObject({
    answer: "Test draft",
    model: expect.any(String),
    responseTimeMs: expect.any(Number),
    cached: false,
    sources: [{ id: faq, score: 1 }],
  });
  expect(await Log.countDocuments()).toBe(1);
});
test("FAQ edit invalidates AI answer", async () => {
  expect((await ask()).body.cached).toBe(true);
  await api
    .patch("/api/faqs/" + faq)
    .send({ answer: "New answer" })
    .expect(200);
  const { body } = await ask();
  expect(body.cached).toBe(false);
  expect(body.sources[0].answer).toBe("New answer");
});
test("draft never auto-sends", async () => {
  await api.post("/api/ai/suggest-reply/" + id).expect(200);
  expect((await api.get(url + "/messages")).body).toHaveLength(1);
});
test("AI failure returns 503", async () => {
  ai.chat.mockRejectedValueOnce(
    Object.assign(Error("offline"), { status: 503 }),
  );
  await api.post("/api/ai/ask").send({ query: "another question" }).expect(503);
});
test("delete FAQ", () => api.delete("/api/faqs/" + faq).expect(204));
test("delete ticket", async () => {
  await api.delete(url).expect(204);
  await api.get(url).expect(404);
});

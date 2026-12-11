const request = require("supertest"),
  express = require("express"),
  access = require("../src/middleware/access"),
  { validateVectors } = require("../src/services/ollama");
const password = require("crypto").randomBytes(32).toString("hex");
function setup() {
  const app = express();
  app.use(express.json());
  access(app, password, "https://demo.example");
  app.use("/api", (req, res) => res.json({ ok: true }));
  return request(app);
}
test("only minimal probe is public", async () => {
  const api = setup();
  expect((await api.get("/healthz")).body).toEqual({ ok: true });
  await api.get("/api/health").expect(401);
  await api.delete("/api/tickets/x").expect(401);
  await api.post("/api/ai/ask").expect(401);
});
test("reject wrong origin", () =>
  setup()
    .get("/api/tickets")
    .set("Origin", "https://untrusted.example")
    .expect(403));
test("reject invalid password and modified token", async () => {
  const api = setup();
  await api.post("/api/session").send({ password: "wrong" }).expect(401);
  const { body } = await api
    .post("/api/session")
    .send({ password })
    .expect(200);
  await api
    .get("/api/tickets")
    .set("Authorization", "Bearer " + body.token + "a")
    .expect(401);
  await api
    .get("/api/tickets")
    .set("Authorization", "Bearer " + body.token)
    .expect(200);
});
test("bound failed logins", async () => {
  const api = setup();
  for (let i = 0; i < 6; i++)
    await api.post("/api/session").send({ password: "bad" }).expect(401);
  await api.post("/api/session").send({ password }).expect(429);
});
test("rate limit AI even with valid token", async () => {
  const api = setup();
  const { body } = await api.post("/api/session").send({ password });
  for (let i = 0; i < 9; i++)
    await api
      .post("/api/ai/ask")
      .set("Authorization", "Bearer " + body.token)
      .expect(i < 8 ? 200 : 429);
});
test("reject wrong dimension and zero vectors", () => {
  expect(() => validateVectors([[1, 0]], 1, 768)).toThrow();
  expect(() => validateVectors([[0, 0]], 1, 2)).toThrow();
});
test("refuse local database in production", () =>
  expect(() =>
    require("../src/config/cloud")({ ...process.env, NODE_ENV: "production" }),
  ).toThrow(/Atlas/));

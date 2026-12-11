const r = require("express").Router(),
  { z } = require("zod"),
  { mongo } = require("../config/db"),
  { FAQ, Agent } = require("../models"),
  t = require("../controllers/tickets"),
  cache = require("../services/cache"),
  ai = require("../services/ollama"),
  rag = require("../services/rag"),
  check = require("../utils/check");
const send = (fn) => async (req, res) => res.json(await fn(req));
r.route("/tickets").get(t.list).post(t.save);
r.route("/tickets/:id")
  .get(
    send((req) =>
      cache.cached("ticket:" + req.params.id, 120, () => t.find(req.params.id)),
    ),
  )
  .patch(t.save)
  .delete(t.remove);
r.route("/tickets/:id/messages").get(t.messages).post(t.messages);
r.get(
  "/agents",
  send(() => Agent.find()),
);
r.get("/dashboard/stats", send(t.stats));
r.get("/cache/stats", send(cache.stats));
const str = z.string().trim().min(1).max(300);
const faq = z
  .object({
    question: str,
    answer: str.max(2000),
    category: str,
    title: str.optional(),
    source: str.default("Store handbook"),
  })
  .strict();
r.get(
  "/faqs",
  send(() => FAQ.find().sort({ updatedAt: -1 })),
);
r.post("/faqs", async (req, res) => {
  const data = faq.parse(req.body),
    doc = new FAQ({ ...data, title: data.title || data.question });
  await rag.index([doc]);
  res.status(201).json(await FAQ.findById(doc.id));
});
r.patch(
  "/faqs/:id",
  send(async (req) => {
    const doc = check(await FAQ.findById(req.params.id));
    const data = faq.partial().parse(req.body);
    Object.assign(doc, data);
    if (data.question && !data.title) doc.title = data.question;
    await rag.index([doc]);
    return FAQ.findById(doc.id);
  }),
);
r.delete("/faqs/:id", async (req, res) => {
  check(await FAQ.findByIdAndDelete(req.params.id));
  res.sendStatus(204);
});
r.post(
  "/faqs/reindex",
  send(async () => rag.index(await FAQ.find())),
);
r.post(
  "/ai/ask",
  send((req) =>
    rag.ask(
      z
        .object({ query: str.max(2000) })
        .strict()
        .parse(req.body).query,
    ),
  ),
);
r.post(
  "/ai/suggest-reply/:ticketId",
  send(async (req) => {
    const ticket = await t.find(req.params.ticketId);
    return rag.ask(ticket.subject + " " + ticket.description, ticket);
  }),
);
r.get(
  "/health",
  send(async () => {
    const env = process.env;
    const [mongodb, redis, models] = await Promise.all([
      mongo.connection.readyState === 1
        ? mongo.connection.db
            .admin()
            .ping()
            .then(() => true)
            .catch(() => false)
        : false,
      cache.stats(),
      ai.models().catch(() => null),
    ]);
    const available = (m) =>
      !!models?.some((x) => x === m || x === m + ":latest");
    return {
      backend: true,
      mongodb,
      redis: redis.connected,
      ollama: !!models,
      modelName: env.OLLAMA_MODEL,
      embeddingName: env.OLLAMA_EMBED_MODEL,
      llm: available(env.OLLAMA_MODEL),
      embed: available(env.OLLAMA_EMBED_MODEL),
      indexed: mongodb
        ? await FAQ.countDocuments({
            embeddingModel: env.OLLAMA_EMBED_MODEL,
            embedding: { $size: Number(env.EMBED_DIM) },
          })
        : null,
      ...redis,
    };
  }),
);
module.exports = r;

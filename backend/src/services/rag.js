const { FAQ, Log, Message } = require("../models"),
  ai = require("./ollama"),
  cache = require("./cache"),
  env = process.env;
const hash = (x) =>
  require("crypto")
    .createHash("sha256")
    .update(JSON.stringify(x))
    .digest("hex");
const normalize = (q) => q.trim().toLowerCase().replace(/\s+/g, " ");
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
function cosine(a, b) {
  return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
}
async function index(docs) {
  for (let i = 0; i < docs.length; i += 8) {
    const batch = docs.slice(i, i + 8);
    const vectors = await ai.embed(
      batch.map((f) => "search_document: " + f.question + " " + f.answer),
    );
    for (const [j, f] of batch.entries()) {
      f.embedding = vectors[j];
      f.embeddingModel = env.OLLAMA_EMBED_MODEL;
      await f.save();
    }
  }
  return { indexed: docs.length };
}
async function ask(query, ticket) {
  const start = Date.now(),
    model = env.OLLAMA_MODEL,
    embeddingModel = env.OLLAMA_EMBED_MODEL;
  const history = ticket
    ? await Message.find({ ticketId: ticket._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    : [];
  const context = ticket
    ? {
        id: ticket.ticketId,
        subject: ticket.subject,
        description: ticket.description.slice(0, 1800),
        status: ticket.status,
        updated: ticket.updatedAt,
        conversation: history
          .reverse()
          .map((m) => [m.senderType, m.message.slice(-500)]),
      }
    : null;
  const latest = history.filter((m) => m.senderType === "Customer").at(-1);
  const q = normalize(latest?.message || query).slice(0, 2500);
  const version = hash(
    await FAQ.find().select("_id updatedAt __v").sort({ _id: 1 }).lean(),
  );
  const base = [
    "cloud-v1",
    env.EMBED_DIM,
    env.OLLAMA_BASE_URL,
    q,
    version,
    embeddingModel,
    env.MIN_SCORE,
  ];
  const k = "ai:" + hash([...base, context, model]);
  let result = await cache.read(k);
  const cached = !!result;
  if (!result) {
    const sources = await cache.cached("faq:" + hash(base), 600, async () => {
      const [vector] = await ai.embed(["search_query: " + q]);
      const docs = await FAQ.find({
        embeddingModel,
        embedding: { $exists: true },
      })
        .select("+embedding")
        .lean();
      if (!docs.length)
        throw Object.assign(Error("Knowledge base requires indexing."), {
          status: 503,
        });
      ai.validateVectors(
        docs.map((f) => f.embedding),
        docs.length,
        vector.length,
      );
      return docs
        .map((f) => ({
          id: f._id,
          title: f.title,
          question: f.question,
          answer: f.answer,
          source: f.source,
          score: cosine(vector, f.embedding),
        }))
        .filter((s) => s.score >= Number(env.MIN_SCORE))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .filter((s, i, top) => s.score >= top[0].score - 0.11);
    });
    const answer = await ai.chat({
      question: q,
      context,
      evidence: sources.map((s) => [s.question, s.answer]),
    });
    result = { answer, sources, model };
    await cache.write(k, result, 900);
  }
  const responseTimeMs = Date.now() - start;
  await Log.create({
    ticketId: ticket?._id,
    query: q,
    generatedAnswer: result.answer,
    retrievedSources: result.sources,
    model,
    cacheHit: cached,
    responseTime: responseTimeMs,
  });
  return { ...result, cached, responseTimeMs };
}
module.exports = { index, ask, cosine };

throw new Error(
  "Legacy smoke test disabled in deployment copy. Use isolated npm test.",
);
const db = require("../src/config/db"),
  assert = require("node:assert/strict"),
  { Ticket, FAQ } = require("../src/models"),
  { key } = require("../src/services/cache");
const base = "http://127.0.0.1:" + process.env.PORT + "/api";
async function call(path, method = "GET", body) {
  const r = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error(path + " " + (await r.text()));
  return r.status === 204 ? null : r.json();
}
async function main() {
  await db.connect();
  const token = require("crypto").randomUUID().slice(0, 8);
  let url, faq;
  try {
    console.log(await call("/health"));
    const t = await call("/tickets", "POST", {
      customerName: "Smoke Check",
      customerEmail: "qa@example.com",
      subject: "Reset password",
      description: "How do I reset my password?",
      priority: "High",
      category: "Password reset",
    });
    url = "/tickets/" + t.ticketId;
    assert.equal((await call("/tickets?search=" + t.ticketId)).total, 1);
    await call(url);
    const k = key("ticket:" + t.ticketId);
    assert.equal(JSON.parse(await db.redis.get(k)).ticketId, t.ticketId);
    const ttl = await db.redis.ttl(k);
    assert(ttl > 0 && ttl <= 120);
    await call(url, "PATCH", { status: "In Progress" });
    assert.equal(await db.redis.get(k), null);
    await db.mongo.disconnect();
    await db.connect();
    assert.equal((await Ticket.findById(t._id)).status, "In Progress");
    console.log(
      "Search, reconnect, status, Redis GET TTL invalidation passed",
      ttl,
    );
    const draft = await call("/ai/suggest-reply/" + t.ticketId, "POST");
    console.log(
      draft.answer,
      draft.sources.map((s) => [s.question, s.score]),
    );
    assert(
      draft.sources.some((s) => /reset/i.test(s.question)) &&
        /reset|forgot/i.test(draft.answer),
    );
    assert.equal((await call(url + "/messages")).length, 0);
    const query =
      "How many days does Orbit Sapphire " + token + " pickup take?";
    const f = await call("/faqs", "POST", {
      question: query,
      category: "Shipping",
      answer: "Orbit Sapphire " + token + " pickup takes 12 days.",
    });
    faq = "/faqs/" + f._id;
    assert(
      (await FAQ.findById(f._id).select("+embedding")).embedding.length > 0,
    );
    const ask = () => call("/ai/ask", "POST", { query });
    const a = await ask(),
      b = await ask();
    console.log(
      a.answer,
      a.cached,
      b.cached,
      a.sources.map((s) => s.question),
    );
    assert(
      !a.cached &&
        b.cached &&
        a.answer === b.answer &&
        a.sources.some((s) => s.id === f._id),
    );
    await call(faq, "PATCH", {
      answer: "Orbit Sapphire " + token + " pickup takes 18 days.",
    });
    const c = await ask();
    console.log(c.answer, c.cached);
    assert(
      !c.cached &&
        c.sources.some((s) => s.id === f._id && s.answer.includes("18")) &&
        c.answer.includes("18"),
    );
    console.log("Live RAG, version change and Redis HIT passed");
  } finally {
    if (faq) await call(faq, "DELETE");
    if (url) await call(url, "DELETE");
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(db.close);

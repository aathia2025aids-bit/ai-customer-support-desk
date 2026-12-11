const crypto = require("crypto");
const digest = (s) => crypto.createHash("sha256").update(s).digest();
const equal = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
function guard(app, password, origin) {
  const sign = (s) =>
    crypto
      .createHmac("sha256", password)
      .update("desk:" + s)
      .digest("base64url");
  const buckets = new Map();
  function limit(key, max) {
    const minute = Math.floor(Date.now() / 60000);
    let bucket = buckets.get(key);
    if (!bucket || bucket.minute !== minute) {
      if (buckets.size >= 2048) {
        for (const [k, v] of buckets)
          if (v.minute !== minute) buckets.delete(k);
        if (buckets.size >= 2048) return false;
      }
      bucket = { minute, count: 0 };
      buckets.set(key, bucket);
    }
    return ++bucket.count <= max;
  }
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Strict-Transport-Security": "max-age=31536000",
    });
    if (req.headers.origin && req.headers.origin !== origin)
      return res.status(403).json({ error: "Origin denied" });
    if (!limit("ip:" + req.ip, 120))
      return res.status(429).json({ error: "Too many requests" });
    next();
  });
  app.get("/healthz", (req, res) => res.json({ ok: true }));
  app.post("/api/session", (req, res) => {
    if (!limit("auth:" + req.ip, 6) || !limit("auth-global", 30))
      return res.status(429).json({ error: "Try again in a minute" });
    if (
      typeof req.body?.password !== "string" ||
      !equal(password, req.body.password)
    )
      return res.status(401).json({ error: "Access denied" });
    const payload =
      Date.now() + 3600000 + "." + crypto.randomBytes(16).toString("hex");
    res.json({ token: payload + "." + sign(payload) });
  });
  app.use("/api", (req, res, next) => {
    const token = req
      .get("authorization")
      ?.match(/^Bearer ([0-9]+)\.([a-f0-9]{32})\.([A-Za-z0-9_-]+)$/);
    if (
      !token ||
      Number(token[1]) <= Date.now() ||
      !equal(token[3], sign(token[1] + "." + token[2]))
    )
      return res.status(401).json({ error: "Sign in required" });
    const path = req.path.toLowerCase().replace(/\/+/g, "/");
    if (
      (path.startsWith("/ai/") ||
        (req.method !== "GET" && path.startsWith("/faqs"))) &&
      (!limit("ai:" + req.ip, 8) || !limit("ai-global", 16))
    )
      return res
        .status(429)
        .json({ error: "AI request limit reached. Wait one minute." });
    if (path.startsWith("/faqs/reindex") && !limit("reindex", 1))
      return res
        .status(429)
        .json({ error: "Reindex limited to once a minute" });
    next();
  });
}
module.exports = guard;

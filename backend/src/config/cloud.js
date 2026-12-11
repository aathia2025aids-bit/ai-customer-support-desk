function validate(e) {
  const requireValue = (k) => {
    if (!e[k]?.trim()) throw Error("Missing " + k);
    return e[k];
  };
  if (e.NODE_ENV === "test") {
    if (
      e.MONGODB_URI !== "mongodb://127.0.0.1:27387" ||
      e.REDIS_URL !== "redis://127.0.0.1:6387"
    )
      throw Error("Use isolated test services");
    return;
  }
  if (e.NODE_ENV !== "production")
    throw Error("Set NODE_ENV to production for hosted startup");
  const mongo = new URL(requireValue("MONGODB_URI")),
    redis = new URL(requireValue("REDIS_URL"));
  if (
    mongo.protocol !== "mongodb+srv:" ||
    !mongo.hostname.endsWith(".mongodb.net") ||
    !mongo.password ||
    /tlsinsecure|tlsallow|ssl=false|tls=false/i.test(mongo.search)
  )
    throw Error("Secure Atlas URI required");
  if (
    redis.protocol !== "rediss:" ||
    !redis.password ||
    !redis.hostname.endsWith(".upstash.io")
  )
    throw Error("TLS Upstash URL required");
  const origin = new URL(requireValue("FRONTEND_URL"));
  if (origin.protocol !== "https:" || origin.origin !== e.FRONTEND_URL)
    throw Error("One exact HTTPS frontend origin required");
  if (requireValue("DEMO_PASSWORD").length < 24)
    throw Error("Generate a random demo password of 24+ characters");
  if (e.AI_PROVIDER === "cloudflare") {
    if (!/^[0-9a-f]{32}$/i.test(requireValue("CF_ACCOUNT_ID")))
      throw Error("Invalid Cloudflare account");
    requireValue("CF_AI_TOKEN");
    if (
      e.OLLAMA_MODEL !== "@cf/meta/llama-3.1-8b-instruct-fp8-fast" ||
      e.OLLAMA_EMBED_MODEL !== "@cf/baai/bge-small-en-v1.5" ||
      +e.EMBED_DIM !== 384 ||
      !(+e.MIN_SCORE > 0 && +e.MIN_SCORE <= 1)
    )
      throw Error("Cloudflare model settings mismatch");
    return;
  }
  const host = new URL(requireValue("OLLAMA_BASE_URL"));
  if (
    host.protocol !== "https:" ||
    host.username ||
    host.password ||
    host.search ||
    host.hash ||
    /localhost|^127\.|^0\.|^\[::1\]/i.test(host.hostname)
  )
    throw Error("Hosted HTTPS inference required");
  for (const k of ["OLLAMA_TOKEN", "OLLAMA_MODEL", "OLLAMA_EMBED_MODEL"])
    requireValue(k);
  if (
    !Number.isInteger(+e.EMBED_DIM) ||
    +e.EMBED_DIM < 1 ||
    !(+e.MIN_SCORE > 0 && +e.MIN_SCORE <= 1)
  )
    throw Error("Invalid embedding configuration");
}
module.exports = validate;

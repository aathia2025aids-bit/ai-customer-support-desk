Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: "mongodb://127.0.0.1:27387",
  REDIS_URL: "redis://127.0.0.1:6387",
  OLLAMA_BASE_URL: "http://127.0.0.1:1",
  OLLAMA_MODEL: "qwen2.5:3b",
  OLLAMA_EMBED_MODEL: "nomic-embed-text",
  MIN_SCORE: "0.52",
  EMBED_DIM: "2",
  FRONTEND_URL: "https://demo.example",
});

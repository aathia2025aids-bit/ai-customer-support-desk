const ai = require("../src/services/ollama");
const old = global.fetch;
beforeEach(() => {
  Object.assign(process.env, {
    AI_PROVIDER: "cloudflare",
    EMBED_DIM: "384",
    OLLAMA_MODEL: "@cf/meta/llama-3.1-8b-instruct-fp8-fast",
    OLLAMA_EMBED_MODEL: "@cf/baai/bge-small-en-v1.5",
    CF_ACCOUNT_ID: "a".repeat(32),
    CF_AI_TOKEN: require("crypto").randomUUID(),
  });
  global.fetch = jest.fn();
});
afterEach(() => {
  global.fetch = old;
});
test("Workers AI batch embeddings remove Nomic prefixes", async () => {
  fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      result: { data: [Array(384).fill(1)] },
    }),
  });
  expect((await ai.embed(["search_query: refund"]))[0]).toHaveLength(384);
  expect(JSON.parse(fetch.mock.calls[0][1].body).text).toEqual(["refund"]);
});
test("forward grounded evidence", async () => {
  fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ success: true, result: { response: "Test only" } }),
  });
  expect(await ai.chat({ evidence: ["Example policy"] })).toBe("Test only");
  expect(fetch.mock.calls[0][1].body).toContain("Example policy");
});
test("quota errors fail closed", async () => {
  fetch.mockResolvedValue({ ok: false, status: 429 });
  await expect(ai.embed(["query"])).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(1);
});

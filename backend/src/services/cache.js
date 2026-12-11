const { redis, mongo } = require("../config/db");
const key = (k) => "support:" + mongo.connection.name + ":" + k;
let hits = 0,
  misses = 0;
async function cmd(fn) {
  if (redis.isReady)
    try {
      return await fn();
    } catch (e) {
      console.warn(e.message);
    }
}
async function read(k) {
  const v = await cmd(() => redis.get(key(k)));
  if (v) {
    hits++;
    return JSON.parse(v);
  }
  misses++;
}
const write = (k, v, EX) =>
  cmd(() => redis.set(key(k), JSON.stringify(v), { EX }));
async function cached(k, t, load) {
  let v = await read(k);
  if (v !== undefined) return v;
  v = await load();
  await write(k, v, t);
  return v;
}
async function invalidate(id) {
  await cmd(() => redis.del([key("dashboard:stats"), key("ticket:" + id)]));
}
const stats = async () => ({
  connected: (await cmd(() => redis.ping())) === "PONG",
  hits,
  misses,
  hitRate: Math.round((100 * hits) / (hits + misses || 1)),
});
module.exports = { key, read, write, cached, invalidate, stats };

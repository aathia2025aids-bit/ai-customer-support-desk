require("dotenv").config({
  path: require("path").join(__dirname, "../../.env"),
});
require("./cloud")(process.env);
const mongo = require("mongoose"),
  redis = require("redis").createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
    socket: { connectTimeout: 1800, reconnectStrategy: () => 2000 },
  });
redis.on("error", (e) => console.warn("Redis connection unavailable"));
async function connect(dbName = "ai_customer_support") {
  if (!redis.isOpen) redis.connect().catch(() => console.warn("Cache offline"));
  await mongo.connect(process.env.MONGODB_URI, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  });
}
async function close() {
  if (redis.isOpen) redis.destroy();
  await mongo.disconnect();
}
module.exports = { mongo, redis, connect, close };

import { loadEnv } from "vite";
const { VITE_API_URL } = loadEnv("production", process.cwd(), "VITE_");
if (!/^https:\/\/[a-z0-9-]+\.onrender\.com\/api$/.test(VITE_API_URL || ""))
  throw Error("Set VITE_API_URL to the HTTPS Render origin plus /api");

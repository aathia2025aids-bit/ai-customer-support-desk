require("./config/db");
const express = require("express"),
  app = express();
app.use(
  require("cors")({ origin: process.env.FRONTEND_URL }),
  express.json({ limit: "64kb" }),
);
if (process.env.NODE_ENV !== "test")
  require("./middleware/access")(
    app,
    process.env.DEMO_PASSWORD,
    process.env.FRONTEND_URL,
  );
app.use("/api", require("./routes"));
app.use((req, res) => res.status(404).json({ error: "Unknown endpoint" }));
app.use(require("./middleware/error"));
module.exports = app;

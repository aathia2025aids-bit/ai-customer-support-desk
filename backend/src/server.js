const db = require("./config/db"),
  app = require("./app");
db.connect()
  .then(() =>
    app.listen(process.env.PORT, "0.0.0.0", () =>
      console.log("SupportDesk API ready"),
    ),
  )
  .catch((e) => {
    console.error("SupportDesk failed to connect. Check service settings.");
    process.exit(1);
  });

const db = require("../src/config/db"),
  { Agent, Ticket, Message, FAQ, status, priority } = require("../src/models"),
  rag = require("../src/services/rag"),
  data = require("../data/faqs.json");
async function seed() {
  await db.connect();
  if (
    (await Ticket.exists({})) ||
    (await FAQ.exists({})) ||
    (await Agent.exists({}))
  )
    throw Error("Cloud seeding requires an empty demo database");
  const agents = ["Maya Rao", "Alex Chen", "Sam Patel"];
  for (const name of agents) {
    const email = name.split(" ")[0].toLowerCase() + "@orbit.example";
    await Agent.updateOne(
      { email },
      {
        $setOnInsert: {
          name,
          email,
          role: "Support agent",
          availability: true,
        },
      },
      { upsert: true },
    );
  }
  for (const [category, question, answer] of data)
    await FAQ.updateOne(
      { question },
      {
        $setOnInsert: {
          title: question,
          category,
          question,
          answer,
          source: "Orbit • fictional demo policy",
        },
      },
      { upsert: true, timestamps: false },
    );
  await FAQ.updateMany(
    { createdAt: null },
    { $set: { createdAt: new Date() } },
  );
  const names = [
    "Anika Shah",
    "Liam Brooks",
    "Priya Sen",
    "Dev Mehta",
    "Sara Ali",
    "Evan Lee",
    "Aarav Roy",
    "Mia Das",
    "Noah Kim",
    "Isha Nair",
    "Kabir Jain",
    "Zoe Park",
    "Arjun Lal",
    "Leah Singh",
    "Rohan Bose",
    "Aisha Khan",
  ];
  const subjects = [
    "Locked out of my account",
    "New email address",
    "Card declined at checkout",
    "Refund eligibility",
    "Tracking link missing",
    "Standard delivery estimate",
    "Orbit Buds pairing issue",
    "Return a gift",
    "Warranty coverage",
    "Stop Plus renewal",
    "Package marked delivered",
    "Wrong delivery address",
    "Duplicate card charge",
    "Refund still pending",
    "Damaged parcel",
    "Invoice for work",
  ];
  for (const [i, customerName] of names.entries()) {
    const ticketId = "SD-" + (1048 - i);
    if (await Ticket.exists({ ticketId })) continue;
    const [category, description] = data[i],
      createdAt = new Date(Date.now() - (i + 1) * 3600000),
      state = status[[0, 1, 0, 2, 1, 0, 2, 3][i % 8]];
    const t = await Ticket.create({
      ticketId,
      customerName,
      customerEmail: customerName.split(" ")[0].toLowerCase() + "@example.com",
      subject: subjects[i],
      description,
      category,
      priority: priority[[2, 1, 3, 0, 1, 2, 1, 0][i % 8]],
      status: state,
      assignedTo: agents[i % 3],
      createdAt,
      updatedAt: createdAt,
      resolvedAt: ["Resolved", "Closed"].includes(state) ? createdAt : null,
    });
    if (i % 3 === 0)
      await Message.create({
        ticketId: t._id,
        message: data[i][2],
        senderName: t.assignedTo,
        senderType: "Agent",
        aiGenerated: false,
        createdAt: new Date(+createdAt + 60000),
      });
  }
  await require("../src/services/cache").invalidate("seed");
  console.log(
    await rag.index(
      await FAQ.find({
        $or: [
          { embeddingModel: { $ne: process.env.OLLAMA_EMBED_MODEL } },
          { "embedding.0": { $exists: false } },
        ],
      }),
    ),
  );
  console.log(
    "Totals",
    await Ticket.countDocuments(),
    await FAQ.countDocuments(),
    await Agent.countDocuments(),
  );
}
seed()
  .catch((e) => {
    console.error("Demo initialization failed");
    process.exitCode = 1;
  })
  .finally(db.close);

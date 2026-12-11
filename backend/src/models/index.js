const { mongo: m } = require("../config/db");
const model = (name, fields, index) => {
  const s = new m.Schema(fields, {
    timestamps: true,
    optimisticConcurrency: true,
  });
  if (index) s.index(index);
  return m.model(name, s);
};
const status = ["Open", "In Progress", "Resolved", "Closed"],
  priority = ["Low", "Medium", "High", "Urgent"];
const Ticket = model(
  "Ticket",
  {
    ticketId: { type: String, unique: true },
    customerName: String,
    customerEmail: String,
    subject: String,
    description: String,
    category: String,
    priority: { type: String, enum: priority, index: true },
    status: { type: String, enum: status, index: true },
    assignedTo: String,
    resolvedAt: Date,
  },
  {
    subject: "text",
    description: "text",
    customerName: "text",
    ticketId: "text",
  },
);
const ref = { type: m.Schema.Types.ObjectId, ref: "Ticket", index: true };
const Message = model("Message", {
  ticketId: ref,
  senderType: { type: String, enum: ["Customer", "Agent"] },
  senderName: String,
  message: String,
  aiGenerated: Boolean,
});
const FAQ = model("FAQ", {
  title: String,
  question: { type: String, unique: true },
  answer: String,
  category: String,
  source: String,
  embedding: { type: [Number], select: false, default: undefined },
  embeddingModel: String,
});
const Agent = model("Agent", {
  name: String,
  email: { type: String, unique: true },
  role: String,
  availability: Boolean,
});
const Log = model("AiLog", {
  ticketId: ref,
  query: String,
  generatedAnswer: String,
  retrievedSources: Array,
  model: String,
  cacheHit: Boolean,
  responseTime: Number,
});
module.exports = { Ticket, Message, Agent, FAQ, Log, status, priority };

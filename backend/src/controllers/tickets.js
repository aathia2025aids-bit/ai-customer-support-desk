const { Ticket, Message, Agent, status, priority } = require("../models"),
  cache = require("../services/cache"),
  check = require("../utils/check"),
  { z } = require("zod");
const str = z.string().trim().min(1).max(150);
const schema = z
  .object({
    customerName: str,
    customerEmail: str.email(),
    subject: str,
    description: str.max(4000),
    category: str,
    priority: z.enum(priority),
    status: z.enum(status).default("Open"),
    assignedTo: z.string().max(150).default(""),
  })
  .strict();
async function find(id) {
  return check(await Ticket.findOne({ ticketId: str.parse(id) }));
}
async function save(req, res) {
  const t = req.params.id
    ? await find(req.params.id)
    : new Ticket({
        ticketId:
          "SD-" + require("crypto").randomUUID().slice(0, 8).toUpperCase(),
      });
  const data = (t.isNew ? schema : schema.partial()).parse(req.body);
  if (data.assignedTo)
    check(await Agent.exists({ name: data.assignedTo }), 400, "Unknown agent");
  Object.assign(t, data);
  t.resolvedAt = ["Resolved", "Closed"].includes(t.status)
    ? t.resolvedAt || new Date()
    : null;
  const code = t.isNew ? 201 : 200;
  await t.save();
  await cache.invalidate(t.ticketId);
  res.status(code).json(t);
}
async function list(req, res) {
  const page = z.coerce.number().int().min(1).max(100000);
  const {
    search,
    page: p,
    limit,
    ...f
  } = schema
    .pick({ priority: true, status: true, assignedTo: true, category: true })
    .partial()
    .extend({
      search: str.optional(),
      page: page.default(1),
      limit: page.max(100).default(10),
    })
    .parse(req.query);
  if (search) {
    const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    f.$or = [
      "subject",
      "customerName",
      "ticketId",
      "description",
      "customerEmail",
    ].map((k) => ({ [k]: re }));
    f.$or.push({
      _id: { $in: await Message.distinct("ticketId", { message: re }) },
    });
  }
  const [items, total] = await Promise.all([
    Ticket.find(f)
      .sort({ createdAt: -1, _id: -1 })
      .skip((p - 1) * limit)
      .limit(limit),
    Ticket.countDocuments(f),
  ]);
  res.json({ items, total, page: p });
}
async function remove(req, res) {
  const t = await find(req.params.id);
  await t.deleteOne();
  await Message.deleteMany({ ticketId: t._id });
  await cache.invalidate(t.ticketId);
  res.sendStatus(204);
}
async function messages(req, res) {
  const t = await find(req.params.id);
  if (req.method === "GET")
    return res.json(
      await Message.find({ ticketId: t._id }).sort({ createdAt: 1 }),
    );
  const data = z
    .object({
      senderType: z.enum(["Agent", "Customer"]).default("Agent"),
      senderName: str.optional(),
      message: str.max(6000),
      aiGenerated: z.boolean().default(false),
    })
    .strict()
    .parse(req.body);
  const msg = await Message.create({
    ...data,
    ticketId: t._id,
    senderName:
      data.senderName ||
      (data.senderType === "Customer"
        ? t.customerName
        : t.assignedTo || "Support team"),
  });
  await Ticket.updateOne({ _id: t._id }, { $currentDate: { updatedAt: true } });
  await cache.invalidate(t.ticketId);
  res.status(201).json(msg);
}
async function stats() {
  return cache.cached("dashboard:stats", 60, async () => {
    const groups = await Ticket.aggregate([
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]);
    return {
      total: groups.reduce((a, g) => a + g.n, 0),
      ...Object.fromEntries(
        status.map((s) => [s, groups.find((g) => g._id === s)?.n || 0]),
      ),
      urgent: await Ticket.countDocuments({ priority: "Urgent" }),
      recent: await Ticket.find().sort({ updatedAt: -1 }).limit(6),
    };
  });
}
module.exports = { find, save, list, remove, messages, stats };

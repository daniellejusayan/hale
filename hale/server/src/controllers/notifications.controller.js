import { Notification } from "../models/index.js";
import { notFound } from "../lib/httpError.js";

export async function list(req, res) {
  const limit = req.valid.query.limit ?? 30;
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ items, unread });
}

/** The browser records a reminder it just showed, so it appears in the notification centre. */
export async function create(req, res) {
  const doc = await Notification.create({ ...req.valid.body, user: req.user._id });
  res.status(201).json(doc);
}

export async function markRead(req, res) {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.valid.params.id, user: req.user._id },
    { $set: { read: true } },
    { returnDocument: "after" },
  );
  if (!doc) throw notFound("Notification not found.");
  res.json(doc);
}

export async function markAllRead(req, res) {
  const result = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  res.json({ updated: result.modifiedCount });
}

export async function remove(req, res) {
  const doc = await Notification.findOneAndDelete({ _id: req.valid.params.id, user: req.user._id });
  if (!doc) throw notFound("Notification not found.");
  res.status(204).end();
}

export async function clearRead(req, res) {
  const result = await Notification.deleteMany({ user: req.user._id, read: true });
  res.json({ deleted: result.deletedCount });
}

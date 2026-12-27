import { DailyLog } from "../models/index.js";
import { applyAutoTargets } from "../services/nutrition.js";
import { dayRange } from "./crud.js";
import { checkGoals } from "./hooks.js";

const emptyLog = (day) => ({ day, steps: null, waterMl: null, weightKg: null, sleepHours: null, sleepQuality: null });

export async function list(req, res) {
  const logs = await DailyLog.find({ user: req.user._id, ...dayRange(req.valid.query) }).sort({ day: 1 });
  res.json(logs);
}

export async function get(req, res) {
  const log = await DailyLog.findOne({ user: req.user._id, day: req.valid.params.day });
  res.json(log ?? emptyLog(req.valid.params.day));
}

/** If this is the newest weight entry, it becomes the profile weight (targets follow). */
async function syncProfileWeight(req, log) {
  if (typeof log.weightKg !== "number") return;
  const newer = await DailyLog.exists({ user: req.user._id, day: { $gt: log.day }, weightKg: { $type: "number" } });
  if (newer) return;
  req.user.profile.weightKg = log.weightKg;
  applyAutoTargets(req.user);
  await req.user.save();
}

/** PUT /daily/:day — set values for a day (creates the log if needed). null clears a value. */
export async function put(req, res) {
  const { day } = req.valid.params;
  const $set = {}, $unset = {};
  for (const [key, value] of Object.entries(req.valid.body)) {
    if (value === null) $unset[key] = "";
    else $set[key] = value;
  }
  const update = {};
  if (Object.keys($set).length) update.$set = $set;
  if (Object.keys($unset).length) update.$unset = $unset;
  if (!Object.keys(update).length) return get(req, res);

  const log = await DailyLog.findOneAndUpdate({ user: req.user._id, day }, update, {
    upsert: true,
    returnDocument: "after", // return the updated document, not the old one
    runValidators: true, // findOneAndUpdate skips schema validation unless asked
  });
  if ("weightKg" in $set) await syncProfileWeight(req, log);
  await checkGoals(req);
  res.json(log);
}

/** POST /daily/:day/increment — e.g. { field: "waterMl", amount: 250 } for the quick-add buttons. */
export async function increment(req, res) {
  const { day } = req.valid.params;
  const { field, amount } = req.valid.body;
  let log = await DailyLog.findOneAndUpdate(
    { user: req.user._id, day },
    { $inc: { [field]: amount } },
    { upsert: true, returnDocument: "after" },
  );
  if (log[field] < 0) {
    // Never go below zero when the user taps "−".
    log = await DailyLog.findOneAndUpdate({ _id: log._id }, { $set: { [field]: 0 } }, { returnDocument: "after" });
  }
  await checkGoals(req);
  res.json(log);
}

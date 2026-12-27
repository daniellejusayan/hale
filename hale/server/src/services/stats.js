import mongoose from "mongoose";
import { MealEntry, Workout, DailyLog, MoodEntry, MindfulSession } from "../models/index.js";
import { eachDay } from "../lib/dates.js";
import { round } from "../lib/round.js";
import { NUTRIENT_KEYS } from "../data/nutrients.js";

const toId = (id) => (id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(String(id)));

/**
 * Builds one row per day between `from` and `to` (inclusive) with everything
 * the dashboard, charts, goals and insights need. Each collection is summed per
 * day with a MongoDB aggregation pipeline ($match → $group), then merged here.
 * Metrics with no data for a day are null, so charts show gaps instead of zeros.
 */
export async function dailySeries(userId, from, to) {
  const user = toId(userId);
  const match = { $match: { user, day: { $gte: from, $lte: to } } };
  const nutrientSums = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, { $sum: `$nutrients.${k}` }]));

  const [meals, workouts, logs, moods, mindful] = await Promise.all([
    MealEntry.aggregate([match, { $group: { _id: "$day", ...nutrientSums, entries: { $sum: 1 } } }]),
    Workout.aggregate([
      match,
      {
        $group: {
          _id: "$day",
          workouts: { $sum: 1 },
          activeMinutes: { $sum: "$durationMin" },
          caloriesBurned: { $sum: "$calories" },
          distanceKm: { $sum: { $ifNull: ["$distanceKm", 0] } },
          vigorousMinutes: { $sum: { $cond: [{ $eq: ["$intensity", "vigorous"] }, "$durationMin", 0] } },
          strengthSessions: { $sum: { $cond: [{ $eq: ["$type", "strength"] }, 1, 0] } },
          types: { $addToSet: "$type" },
        },
      },
    ]),
    DailyLog.find({ user, day: { $gte: from, $lte: to } }).lean(),
    MoodEntry.aggregate([
      match,
      { $group: { _id: "$day", mood: { $avg: "$mood" }, stress: { $avg: "$stress" }, energy: { $avg: "$energy" }, checkIns: { $sum: 1 } } },
    ]),
    MindfulSession.aggregate([match, { $group: { _id: "$day", mindfulSeconds: { $sum: "$durationSec" }, sessions: { $sum: 1 } } }]),
  ]);

  const byDay = (rows, key = "_id") => new Map(rows.map((r) => [r[key], r]));
  const m = byDay(meals), w = byDay(workouts), l = byDay(logs, "day"), mo = byDay(moods), mi = byDay(mindful);

  return eachDay(from, to).map((day) => {
    const meal = m.get(day), wo = w.get(day), log = l.get(day), mood = mo.get(day), mind = mi.get(day);
    const row = { day };
    for (const k of NUTRIENT_KEYS) row[k] = meal ? round(meal[k], 1) : null;
    row.mealEntries = meal?.entries ?? 0;
    row.workouts = wo?.workouts ?? 0;
    row.activeMinutes = wo?.activeMinutes ?? 0;
    row.caloriesBurned = wo ? round(wo.caloriesBurned) : 0;
    row.distanceKm = wo ? round(wo.distanceKm, 2) : 0;
    row.vigorousMinutes = wo?.vigorousMinutes ?? 0;
    row.strengthSessions = wo?.strengthSessions ?? 0;
    row.workoutTypes = wo?.types ?? [];
    row.steps = log?.steps ?? null;
    row.waterMl = log?.waterMl ?? null;
    row.weightKg = log?.weightKg ?? null;
    row.sleepHours = log?.sleepHours ?? null;
    row.sleepQuality = log?.sleepQuality ?? null;
    row.mood = mood?.mood != null ? round(mood.mood, 1) : null;
    row.stress = mood?.stress != null ? round(mood.stress, 1) : null;
    row.energy = mood?.energy != null ? round(mood.energy, 1) : null;
    row.checkIns = mood?.checkIns ?? 0;
    row.mindfulMinutes = mind ? round(mind.mindfulSeconds / 60, 1) : 0;
    row.logged = Boolean(meal || wo || log || mood || mind);
    return row;
  });
}

/** Average of the non-null values of `field` (null when there are none). */
export function avg(rows, field) {
  const vals = rows.map((r) => r[field]).filter((v) => typeof v === "number");
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

export function sum(rows, field) {
  return rows.reduce((total, r) => total + (typeof r[field] === "number" ? r[field] : 0), 0);
}

/** Consecutive days with any log, ending today (or yesterday if today is empty). */
export function loggingStreak(rows) {
  let i = rows.length - 1;
  if (i >= 0 && !rows[i].logged) i -= 1;
  let streak = 0;
  for (; i >= 0 && rows[i].logged; i -= 1) streak += 1;
  return streak;
}

/** Latest known weight on or before the end of the series. */
export function latestWeight(rows) {
  for (let i = rows.length - 1; i >= 0; i -= 1) if (typeof rows[i].weightKg === "number") return rows[i].weightKg;
  return null;
}

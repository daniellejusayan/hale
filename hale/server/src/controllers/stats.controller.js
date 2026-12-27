import mongoose from "mongoose";
import { Workout } from "../models/index.js";
import { addDays, diffDays, startOfWeek } from "../lib/dates.js";
import { round } from "../lib/round.js";
import { badRequest } from "../lib/httpError.js";
import { dailySeries, avg, sum, loggingStreak, latestWeight } from "../services/stats.js";

/** GET /stats/summary?day= — everything the dashboard needs for one day. */
export async function summary(req, res) {
  const day = req.valid.query.day ?? req.today;
  const weekStartsOn = req.user.preferences?.weekStartsOn ?? 1;
  const weekStart = startOfWeek(day, weekStartsOn);
  const from = addDays(day, -29);
  const rows = await dailySeries(req.user._id, from < weekStart ? from : weekStart, day);
  const today = rows[rows.length - 1];
  const week = rows.filter((r) => r.day >= weekStart);
  const last7 = rows.slice(-7);
  const weights = rows.filter((r) => typeof r.weightKg === "number");

  res.json({
    day,
    today,
    targets: req.user.targets,
    week: {
      from: weekStart,
      to: addDays(weekStart, 6),
      workouts: sum(week, "workouts"),
      activeMinutes: sum(week, "activeMinutes"),
      caloriesBurned: sum(week, "caloriesBurned"),
      distanceKm: round(sum(week, "distanceKm"), 1),
      avgSleep: round(avg(week, "sleepHours"), 1),
      avgMood: round(avg(week, "mood"), 1),
      avgSteps: round(avg(week, "steps")),
    },
    last7,
    streak: loggingStreak(rows.filter((r) => r.day <= day)),
    weight: {
      latest: latestWeight(rows) ?? req.user.profile?.weightKg ?? null,
      first30: weights[0]?.weightKg ?? null,
      change30: weights.length >= 2 ? round(weights[weights.length - 1].weightKg - weights[0].weightKg, 1) : null,
    },
  });
}

/** GET /stats/trends?from=&to= — one row per day for the charts (max 1 year). */
export async function trends(req, res) {
  const to = req.valid.query.to ?? req.today;
  const from = req.valid.query.from ?? addDays(to, -29);
  if (diffDays(from, to) > 366) throw badRequest("Pick a range of one year or less.");
  const rows = await dailySeries(req.user._id, from, to);
  const fields = ["calories", "protein", "carbs", "fat", "caloriesBurned", "activeMinutes", "steps", "waterMl", "sleepHours", "mood", "stress", "weightKg"];
  const averages = Object.fromEntries(fields.map((f) => [f, round(avg(rows, f), 1)]));
  averages.workoutsPerWeek = round((sum(rows, "workouts") / rows.length) * 7, 1);
  const logged = rows.filter((r) => r.mealEntries > 0);
  for (const f of ["calories", "protein", "carbs", "fat"]) averages[f] = round(avg(logged, f), 1); // only days with food logged
  res.json({ from, to, rows, averages });
}

/** GET /stats/workouts?from=&to= — totals per activity type ($group by type). */
export async function workoutBreakdown(req, res) {
  const to = req.valid.query.to ?? req.today;
  const from = req.valid.query.from ?? addDays(to, -29);
  const rows = await Workout.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(req.user._id)), day: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: "$type",
        sessions: { $sum: 1 },
        minutes: { $sum: "$durationMin" },
        calories: { $sum: "$calories" },
        distanceKm: { $sum: { $ifNull: ["$distanceKm", 0] } },
      },
    },
    { $sort: { minutes: -1 } },
  ]);
  res.json({ from, to, types: rows.map(({ _id, ...r }) => ({ type: _id, ...r, calories: round(r.calories), distanceKm: round(r.distanceKm, 1) })) });
}

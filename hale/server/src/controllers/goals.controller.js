import { Goal, DailyLog } from "../models/index.js";
import { GOAL_METRICS } from "../data/goalMetrics.js";
import { badRequest, notFound } from "../lib/httpError.js";
import { goalsWithProgress } from "../services/goals.js";
import { checkGoals } from "./hooks.js";

const progressOptions = (req) => ({
  today: req.today,
  weekStartsOn: req.user.preferences?.weekStartsOn ?? 1,
  profileWeight: req.user.profile?.weightKg,
});

async function currentWeight(req) {
  const last = await DailyLog.findOne({ user: req.user._id, weightKg: { $type: "number" } }).sort({ day: -1 });
  return last?.weightKg ?? req.user.profile?.weightKg ?? null;
}

async function withProgress(req, id) {
  const all = await goalsWithProgress(req.user._id, progressOptions(req));
  return all.find((g) => g.id === String(id));
}

export async function list(req, res) {
  res.json(await goalsWithProgress(req.user._id, progressOptions(req)));
}

export async function create(req, res) {
  const { metric, title, period, target, active } = req.valid.body;
  const def = GOAL_METRICS[metric];
  const chosenPeriod = period ?? def.defaultPeriod;
  if (!def.periods.includes(chosenPeriod)) throw badRequest(`${def.label} goals can be: ${def.periods.join(", ")}.`);

  const goal = { user: req.user._id, metric, title, period: chosenPeriod, target, active, direction: def.direction };
  if (metric === "weight") {
    const start = await currentWeight(req);
    if (start == null) throw badRequest("Log your weight first so we know where you're starting from.");
    goal.startValue = start;
    goal.direction = target < start ? "down" : "up";
  }
  const doc = await Goal.create(goal);
  await checkGoals(req);
  res.status(201).json(await withProgress(req, doc._id));
}

export async function update(req, res) {
  const goal = await Goal.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!goal) throw notFound("Goal not found.");
  const def = GOAL_METRICS[goal.metric];
  const { period, ...rest } = req.valid.body;
  if (period && !def.periods.includes(period)) throw badRequest(`${def.label} goals can be: ${def.periods.join(", ")}.`);
  goal.set({ ...rest, ...(period ? { period } : {}) });
  if (goal.metric === "weight" && "target" in rest) goal.direction = rest.target < (goal.startValue ?? rest.target) ? "down" : "up";
  await goal.save();
  await checkGoals(req);
  res.json(await withProgress(req, goal._id));
}

export async function remove(req, res) {
  const goal = await Goal.findOneAndDelete({ _id: req.valid.params.id, user: req.user._id });
  if (!goal) throw notFound("Goal not found.");
  res.status(204).end();
}

/** POST /goals/starter — a sensible first set of goals based on the user's targets. */
export async function starter(req, res) {
  if (await Goal.exists({ user: req.user._id })) return list(req, res);
  const t = req.user.targets || {};
  const p = req.user.profile || {};
  const goals = [
    { metric: "steps", title: `Walk ${Number(t.steps || 8000).toLocaleString("en-US")} steps`, period: "daily", target: t.steps || 8000, direction: "atLeast" },
    { metric: "workouts", title: "Work out 3 times", period: "weekly", target: 3, direction: "atLeast" },
    { metric: "activeMinutes", title: `${t.activeMinutes || 150} active minutes`, period: "weekly", target: t.activeMinutes || 150, direction: "atLeast" },
    { metric: "water", title: "Drink enough water", period: "daily", target: t.water || 2000, direction: "atLeast" },
    { metric: "checkIns", title: "Check in 4 times", period: "weekly", target: 4, direction: "atLeast" },
  ];
  if (p.targetWeightKg && p.weightKg && Math.abs(p.targetWeightKg - p.weightKg) >= 0.5) {
    goals.push({ metric: "weight", title: `Reach ${p.targetWeightKg} kg`, period: "once", target: p.targetWeightKg, startValue: p.weightKg, direction: p.targetWeightKg < p.weightKg ? "down" : "up" });
  }
  await Goal.insertMany(goals.map((g) => ({ ...g, user: req.user._id })));
  res.status(201).json(await goalsWithProgress(req.user._id, progressOptions(req)));
}

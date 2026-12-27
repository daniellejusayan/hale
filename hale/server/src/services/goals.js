import { Goal, Notification, User } from "../models/index.js";
import { GOAL_METRICS } from "../data/goalMetrics.js";
import { addDays, startOfWeek, todayUTC } from "../lib/dates.js";
import { round, clamp } from "../lib/round.js";
import { dailySeries, latestWeight } from "./stats.js";

const HISTORY_DAYS = 7; // daily goals show the last 7 days
const HISTORY_WEEKS = 8; // weekly goals show the last 8 weeks

function periodValue(rows, field, from, to) {
  return rows
    .filter((r) => r.day >= from && r.day <= to)
    .reduce((total, r) => total + (typeof r[field] === "number" ? r[field] : 0), 0);
}

function isMet(goal, value, hasData) {
  if (goal.direction === "atMost") return hasData && value <= goal.target;
  return value >= goal.target;
}

/**
 * Adds live progress to each goal: current value, percent, whether it is met,
 * a streak of consecutive periods met, and a short history for the mini chart.
 */
export async function goalsWithProgress(userId, { today = todayUTC(), weekStartsOn = 1, profileWeight } = {}) {
  const goals = await Goal.find({ user: userId }).sort({ active: -1, createdAt: 1 });
  if (!goals.length) return [];

  const from = addDays(startOfWeek(today, weekStartsOn), -7 * (HISTORY_WEEKS - 1));
  const rows = await dailySeries(userId, from, today);
  const weightNow = latestWeight(rows) ?? profileWeight ?? null;

  return goals.map((goal) => {
    const def = GOAL_METRICS[goal.metric];
    const base = { ...goal.toJSON(), unit: def.unit, label: def.label };

    if (goal.period === "once") {
      // Weight goal: progress = share of the distance from start to target already covered.
      const start = goal.startValue ?? weightNow;
      const current = weightNow;
      let percent = 0;
      if (current != null && start != null) {
        const total = Math.abs(goal.target - start);
        const done = goal.direction === "down" ? start - current : current - start;
        percent = total === 0 ? 100 : clamp((done / total) * 100, 0, 100);
      }
      const met = current != null && (goal.direction === "down" ? current <= goal.target : current >= goal.target);
      return { ...base, current, start, percent: round(percent), met, streak: 0, history: [] };
    }

    const field = def.field;
    const periods = [];
    if (goal.period === "daily") {
      for (let i = HISTORY_DAYS - 1; i >= 0; i -= 1) {
        const day = addDays(today, -i);
        periods.push({ key: day, from: day, to: day, label: day });
      }
    } else {
      const thisWeek = startOfWeek(today, weekStartsOn);
      for (let i = HISTORY_WEEKS - 1; i >= 0; i -= 1) {
        const start = addDays(thisWeek, -7 * i);
        periods.push({ key: start, from: start, to: addDays(start, 6), label: start });
      }
    }

    const history = periods.map((p) => {
      const inRange = rows.filter((r) => r.day >= p.from && r.day <= p.to);
      const hasData = inRange.some((r) => typeof r[field] === "number" && (field !== "calories" || r.mealEntries > 0));
      const value = round(periodValue(rows, field, p.from, p.to), 1);
      return { period: p.key, value, met: isMet(goal, value, hasData) };
    });

    const current = history[history.length - 1];
    // Streak: consecutive met periods, counting back from now. The current period
    // only breaks the streak once it is over, so an unfinished day doesn't reset it.
    let streak = 0;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i].met) streak += 1;
      else if (i === history.length - 1) continue;
      else break;
    }

    const percent = goal.target > 0 ? round((current.value / goal.target) * 100) : 0;
    let status = current.met ? "met" : "in_progress";
    if (goal.direction === "atMost") status = current.value > goal.target ? "over" : "on_track";

    return { ...base, current: current.value, percent, met: current.met, status, streak, history, periodStart: current.period };
  });
}

/**
 * After the user logs something, announce goals that were just completed.
 * The unique `key` (goal + period) makes sure each success is announced once.
 */
export async function notifyCompletedGoals(userId, today) {
  const user = await User.findById(userId).select("preferences profile.weightKg");
  if (!user || user.preferences?.notifications?.achievements === false) return [];
  const goals = await goalsWithProgress(userId, {
    today,
    weekStartsOn: user.preferences?.weekStartsOn ?? 1,
    profileWeight: user.profile?.weightKg,
  });
  const created = [];
  for (const g of goals) {
    if (!g.active || !g.met || g.direction === "atMost") continue;
    const key = g.period === "once" ? `goal:${g.id}:done` : `goal:${g.id}:${g.periodStart}`;
    const when = g.period === "daily" ? "today" : g.period === "weekly" ? "this week" : "";
    try {
      const n = await Notification.create({
        user: userId,
        type: "achievement",
        title: g.period === "once" ? "You reached your target weight!" : `Goal reached: ${g.title || g.label}`,
        body: g.period === "once" ? "Amazing work — time to set your next goal." : `You hit ${formatValue(g.target, g.unit)} ${when}. Keep the streak going!`,
        link: "/goals",
        key,
      });
      created.push(n);
    } catch (err) {
      if (err?.code !== 11000) throw err; // 11000 = already announced
    }
  }
  return created;
}

function formatValue(value, unit) {
  return `${Number(value).toLocaleString("en-US")} ${unit}`;
}

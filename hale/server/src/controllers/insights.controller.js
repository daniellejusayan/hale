import { coachEnabled, env } from "../config/env.js";
import { addDays } from "../lib/dates.js";
import { dailySeries } from "../services/stats.js";
import { goalsWithProgress } from "../services/goals.js";
import { buildInsights } from "../services/insights.js";
import { askCoach, buildCoachContext, CoachError } from "../services/coach.js";
import { HttpError } from "../lib/httpError.js";
import { mentionsCrisis, CRISIS_REPLY, HELPLINE_URL } from "../services/safety.js";

async function recentData(req) {
  const today = req.today;
  const [rows, goals] = await Promise.all([
    dailySeries(req.user._id, addDays(today, -13), today),
    goalsWithProgress(req.user._id, { today, weekStartsOn: req.user.preferences?.weekStartsOn ?? 1, profileWeight: req.user.profile?.weightKg }),
  ]);
  return { today, rows, goals };
}

/** GET /insights — rule-based recommendations (always available). */
export async function list(req, res) {
  const { rows, goals } = await recentData(req);
  res.json({ insights: buildInsights({ user: req.user, rows, goals }), coach: { enabled: coachEnabled, model: coachEnabled ? env.AI_MODEL : null } });
}

/** POST /insights/coach — optional AI coach that answers using the user's recent data. */
export async function coach(req, res) {
  const { message, history } = req.valid.body;
  // Safety first: answer crisis messages straight away with real help. This doesn't depend
  // on the AI being on, fast or within its rate limit.
  if (mentionsCrisis(message)) return res.json({ reply: CRISIS_REPLY, crisis: true, helpline: HELPLINE_URL });

  const { today, rows, goals } = await recentData(req);
  const context = buildCoachContext({ user: req.user, rows, goals, today });
  try {
    const reply = await askCoach({ message, history, context });
    res.json({ reply });
  } catch (err) {
    if (err instanceof CoachError) throw new HttpError(err.status, err.message);
    throw err;
  }
}

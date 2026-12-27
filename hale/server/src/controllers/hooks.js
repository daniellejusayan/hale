import { notifyCompletedGoals } from "../services/goals.js";

/**
 * Runs after anything that can move a goal forward (a workout, meal, water...).
 * Announces newly completed goals. It never fails the user's request.
 */
export async function checkGoals(req) {
  try {
    await notifyCompletedGoals(req.user._id, req.today);
  } catch (err) {
    console.error("Goal check failed:", err.message);
  }
}

import { Workout } from "../models/index.js";
import { estimateCalories } from "../services/calories.js";
import { ownedCrud, dayRange } from "./crud.js";
import { checkGoals } from "./hooks.js";

/**
 * Calories are estimated from MET values unless the user typed their own number.
 * Sending calories: null asks the server to estimate again.
 */
async function prepare(data, req, existing) {
  const merged = { ...(existing?.toObject() ?? {}), ...data };
  const weightKg = req.user.profile?.weightKg;
  const userTyped = typeof data.calories === "number";
  const cleared = data.calories === null;
  const inputsChanged = ["type", "intensity", "durationMin"].some((k) => k in data);

  if (userTyped) {
    data.caloriesEstimated = false;
  } else if (!existing || cleared || (existing.caloriesEstimated && inputsChanged)) {
    data.calories = estimateCalories({ type: merged.type, intensity: merged.intensity, durationMin: merged.durationMin, weightKg });
    data.caloriesEstimated = true;
  }
  return data;
}

const crud = ownedCrud(Workout, {
  sort: { day: -1, createdAt: -1 },
  listFilter: (q) => ({ ...dayRange(q), ...(q.type ? { type: q.type } : {}) }),
  prepare,
  afterWrite: checkGoals,
});

export const { list, get, create, update, remove } = crud;

/** GET /workouts/estimate — live preview for the form. */
export function estimate(req, res) {
  const { type, intensity, durationMin } = req.valid.query;
  res.json({ calories: estimateCalories({ type, intensity, durationMin, weightKg: req.user.profile?.weightKg }) });
}

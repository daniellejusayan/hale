import { activityByKey } from "../data/activities.js";
import { round } from "../lib/round.js";

export const DEFAULT_WEIGHT_KG = 70;

/**
 * Estimated calories burned: MET × weight (kg) × duration (hours).
 * Example: 30 min of moderate running (MET 9.8) at 70 kg ≈ 9.8 × 70 × 0.5 = 343 kcal.
 */
export function estimateCalories({ type, intensity = "moderate", durationMin, weightKg }) {
  const activity = activityByKey[type] ?? activityByKey.other;
  const met = activity.met[intensity] ?? activity.met.moderate;
  const kg = weightKg || DEFAULT_WEIGHT_KG;
  return round(met * kg * (durationMin / 60));
}

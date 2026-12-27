import { ageOn, todayUTC } from "../lib/dates.js";
import { round, clamp } from "../lib/round.js";
import { bmiOf, healthyWeightRange, isUnderweight, minCaloriesFor, proteinWeightKg } from "./health.js";

// Multipliers that turn resting energy (BMR) into total daily energy (TDEE).
export const ACTIVITY_FACTORS = {
  sedentary: 1.2, // desk job, little exercise
  light: 1.375, // light exercise 1–3 days/week
  moderate: 1.55, // moderate exercise 3–5 days/week
  active: 1.725, // hard exercise 6–7 days/week
  very_active: 1.9, // physical job or training twice a day
};

// Daily calorie change for each nutrition goal.
// -500 kcal/day is roughly 0.5 kg (1 lb) per week; +300 supports lean muscle gain.
export const GOAL_ADJUSTMENT = { lose: -500, maintain: 0, gain: 300 };

// Protein in grams per kg of body weight.
const PROTEIN_PER_KG = { lose: 1.8, maintain: 1.4, gain: 1.8 };
// With a health consideration (pregnancy, breastfeeding, a medical condition) Hale uses a
// moderate standard amount instead of a high-protein target, and suggests asking a doctor.
const PROTEIN_PER_KG_CAREFUL = 1.0;

export { MIN_CALORIES } from "./health.js";

export const DEFAULT_TARGETS = {
  calories: 2000,
  protein: 100,
  carbs: 250,
  fat: 65,
  fiber: 28,
  sodium: 2300,
  water: 2000,
  steps: 8000,
  sleep: 8,
  activeMinutes: 150,
};

/** Mifflin–St Jeor equation. Returns null if a needed value is missing. */
export function bmr({ sex, weightKg, heightCm, age }) {
  if (!weightKg || !heightCm || age == null) return null;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const sexConstant = sex === "male" ? 5 : sex === "female" ? -161 : -78; // "other" = midpoint
  return base + sexConstant;
}

/** Suggested daily targets from the profile (used when targets are on "auto"). */
export function suggestTargets(profile = {}, onDay = todayUTC()) {
  const age = ageOn(profile.birthDate, onDay);
  const goal = profile.goal || "maintain";
  const base = bmr({ sex: profile.sex, weightKg: profile.weightKg, heightCm: profile.heightCm, age });
  if (base === null) return { ...DEFAULT_TARGETS, computed: false };

  const tdee = base * (ACTIVITY_FACTORS[profile.activityLevel] ?? ACTIVITY_FACTORS.light);
  const careful = (profile.considerations ?? []).length > 0;
  // No calorie cut when it isn't a safe default: underweight, or a health consideration.
  const noCutReason = goal !== "lose" ? null : isUnderweight(profile) ? "underweight" : careful ? "consideration" : null;
  const adjustment = noCutReason ? 0 : GOAL_ADJUSTMENT[goal];
  const minCalories = minCaloriesFor(profile.sex);
  const calories = Math.max(minCalories, round((tdee + adjustment) / 10) * 10);
  const proteinPerKg = careful ? PROTEIN_PER_KG_CAREFUL : PROTEIN_PER_KG[goal];
  const proteinKg = proteinWeightKg(profile);
  const protein = round(proteinKg * proteinPerKg);
  const fat = round((calories * 0.28) / 9); // 28% of calories from fat (9 kcal per gram)
  const carbs = Math.max(0, round((calories - protein * 4 - fat * 9) / 4)); // the rest from carbs
  const fiber = round((calories / 1000) * 14); // 14 g per 1,000 kcal
  const water = clamp(round((profile.weightKg * 35) / 250) * 250, 1500, 4000); // ~35 ml per kg

  return {
    ...DEFAULT_TARGETS,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    water,
    computed: true,
    bmr: round(base),
    tdee: round(tdee),
    // Explains the numbers (shown in Settings and setup); not saved as targets.
    info: {
      bmi: bmiOf(profile),
      healthyWeight: healthyWeightRange(profile.heightCm),
      minCalories,
      adjustment,
      noCutReason,
      proteinPerKg,
      proteinWeightKg: round(proteinKg, 1),
    },
  };
}

/** Keeps auto targets in sync with the profile; custom targets are left alone. */
export function applyAutoTargets(user) {
  const current = user.targets?.toObject?.() ?? user.targets ?? {};
  if (current.mode === "custom") {
    // Fill gaps (e.g. a target added in a later version) without touching user values.
    const filled = { ...DEFAULT_TARGETS, ...stripEmpty(current), mode: "custom" };
    user.targets = filled;
    return;
  }
  const { computed, bmr: _b, tdee: _t, info: _i, ...suggested } = suggestTargets(user.profile);
  user.targets = { ...suggested, mode: "auto" };
}

function stripEmpty(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null));
}

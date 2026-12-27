import { round } from "../lib/round.js";

// Adult BMI bands (WHO): under 18.5 is underweight, 18.5–24.9 is a healthy weight.
export const HEALTHY_BMI = { min: 18.5, max: 24.9 };

// Lowest daily calories Hale will suggest. 1,200 (women) and 1,500 (men) are the usual
// floors for unsupervised dieting; "other" uses the midpoint, like the BMR formula does.
export const MIN_CALORIES = { female: 1200, male: 1500, other: 1350 };
export const minCaloriesFor = (sex) => MIN_CALORIES[sex] ?? MIN_CALORIES.other;

// Situations where a standard calorie cut and high-protein target are not safe defaults.
export const CONSIDERATIONS = ["pregnant", "breastfeeding", "condition"];

const heightM2 = (heightCm) => (heightCm / 100) ** 2;

/** Body mass index (kg/m²), or null without both measurements. */
export function bmiOf({ weightKg, heightCm } = {}) {
  if (!weightKg || !heightCm) return null;
  return round(weightKg / heightM2(heightCm), 1);
}

/** Healthy weight range for a height, in kg (rounded so both ends are inside the range). */
export function healthyWeightRange(heightCm) {
  if (!heightCm) return null;
  const h2 = heightM2(heightCm);
  return { min: Math.ceil(HEALTHY_BMI.min * h2 * 10) / 10, max: Math.floor(HEALTHY_BMI.max * h2 * 10) / 10 };
}

export const isUnderweight = (profile) => {
  const bmi = bmiOf(profile);
  return bmi != null && bmi < HEALTHY_BMI.min;
};

/**
 * Weight used for the protein target. Per-kg protein advice is meant for a healthy
 * body weight, so above the healthy range we use its top end instead
 * (otherwise a 120 kg person would be told to eat 216 g a day).
 */
export function proteinWeightKg({ weightKg, heightCm } = {}) {
  if (!weightKg) return null;
  const range = healthyWeightRange(heightCm);
  return range ? Math.min(weightKg, range.max) : weightKg;
}

/**
 * Checks a profile about to be saved. Returns { field: message } for problems:
 * - "lose weight" while underweight
 * - a target weight below the healthy range for the user's height
 */
export function profileHealthErrors(profile, changed = {}) {
  const errors = {};
  const range = healthyWeightRange(profile.heightCm);
  if ("goal" in changed && profile.goal === "lose" && isUnderweight(profile)) {
    errors["profile.goal"] = `Your BMI is ${bmiOf(profile)}, which is below the healthy range (${HEALTHY_BMI.min}–${HEALTHY_BMI.max}), so Hale won't set a weight-loss target. Choose Maintain or Build muscle, and talk to a doctor if you're losing weight without trying.`;
  }
  if (("targetWeightKg" in changed || "heightCm" in changed) && profile.targetWeightKg && range && profile.targetWeightKg < range.min) {
    errors["profile.targetWeightKg"] = `Choose a target of at least ${range.min} kg: lower than that is underweight for your height.`;
  }
  return errors;
}

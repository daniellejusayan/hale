// Same rules as server/src/services/health.js, so forms can explain them before saving.
// The server is the one that enforces them.

export const HEALTHY_BMI = { min: 18.5, max: 24.9 };
export const MIN_CALORIES = { female: 1200, male: 1500, other: 1350 };
export const minCaloriesFor = (sex) => MIN_CALORIES[sex] ?? MIN_CALORIES.other;

export const CONSIDERATIONS = [
  { value: "pregnant", label: "Pregnant" },
  { value: "breastfeeding", label: "Breastfeeding" },
  { value: "condition", label: "Managing a medical condition (e.g. diabetes, kidney or heart disease)" },
];

const heightM2 = (heightCm) => (heightCm / 100) ** 2;

export function bmiOf({ weightKg, heightCm } = {}) {
  if (!weightKg || !heightCm) return null;
  return Math.round((weightKg / heightM2(heightCm)) * 10) / 10;
}

export function healthyWeightRange(heightCm) {
  if (!heightCm) return null;
  const h2 = heightM2(heightCm);
  return { min: Math.ceil(HEALTHY_BMI.min * h2 * 10) / 10, max: Math.floor(HEALTHY_BMI.max * h2 * 10) / 10 };
}

export function bmiBand(bmi) {
  if (bmi == null) return null;
  if (bmi < HEALTHY_BMI.min) return { key: "under", label: "below the healthy range" };
  if (bmi <= HEALTHY_BMI.max) return { key: "healthy", label: "in the healthy range" };
  if (bmi < 30) return { key: "over", label: "above the healthy range" };
  return { key: "high", label: "well above the healthy range" };
}

export const isUnderweight = (profile) => bmiBand(bmiOf(profile))?.key === "under";

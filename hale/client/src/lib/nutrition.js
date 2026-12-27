import { round } from "./format.js";

export const NUTRIENT_KEYS = ["calories", "protein", "carbs", "fat", "fiber", "sugar", "sodium", "potassium", "calcium", "iron", "vitaminC"];
export const MACROS = [
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
];
export const MEAL_LABELS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" };

/** Per-serving nutrients × servings, rounded for display and storage. */
export function scaleNutrients(perServing, servings) {
  const out = {};
  for (const key of NUTRIENT_KEYS) {
    const v = Number(perServing?.[key] ?? 0) * Number(servings || 0);
    out[key] = round(v, key === "calories" || key === "sodium" || key === "potassium" || key === "calcium" ? 0 : 1);
  }
  return out;
}

export function emptyNutrients() {
  return Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, ""]));
}

/** Form strings → numbers; empty fields become 0 (calories stays required). */
export function cleanNutrients(values) {
  const out = {};
  for (const key of NUTRIENT_KEYS) {
    const n = Number(values?.[key]);
    out[key] = Number.isFinite(n) && n >= 0 ? n : 0;
  }
  return out;
}

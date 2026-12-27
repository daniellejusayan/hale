// Nutrients tracked for every food. Daily values (DV) are the reference
// amounts used on US nutrition labels for adults, used here to show
// "% of daily value" for micronutrients.
export const NUTRIENTS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g", dv: 28 },
  { key: "sugar", label: "Sugar", unit: "g" },
  { key: "sodium", label: "Sodium", unit: "mg", dv: 2300, limit: true },
  { key: "potassium", label: "Potassium", unit: "mg", dv: 4700 },
  { key: "calcium", label: "Calcium", unit: "mg", dv: 1300 },
  { key: "iron", label: "Iron", unit: "mg", dv: 18 },
  { key: "vitaminC", label: "Vitamin C", unit: "mg", dv: 90 },
];

export const NUTRIENT_KEYS = NUTRIENTS.map((n) => n.key);
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

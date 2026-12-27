// The things a user can set a goal for. `field` is the name of the daily
// metric (see services/stats.js) that measures progress.
export const GOAL_METRICS = {
  steps: { label: "Steps", unit: "steps", field: "steps", periods: ["daily", "weekly"], defaultPeriod: "daily", defaultTarget: 8000, direction: "atLeast" },
  workouts: { label: "Workouts", unit: "sessions", field: "workouts", periods: ["weekly"], defaultPeriod: "weekly", defaultTarget: 3, direction: "atLeast" },
  activeMinutes: { label: "Active minutes", unit: "min", field: "activeMinutes", periods: ["daily", "weekly"], defaultPeriod: "weekly", defaultTarget: 150, direction: "atLeast" },
  distance: { label: "Distance", unit: "km", field: "distanceKm", periods: ["daily", "weekly"], defaultPeriod: "weekly", defaultTarget: 10, direction: "atLeast" },
  caloriesBurned: { label: "Calories burned", unit: "kcal", field: "caloriesBurned", periods: ["daily", "weekly"], defaultPeriod: "daily", defaultTarget: 300, direction: "atLeast" },
  caloriesIn: { label: "Calorie intake", unit: "kcal", field: "calories", periods: ["daily"], defaultPeriod: "daily", defaultTarget: 2000, direction: "atMost" },
  protein: { label: "Protein", unit: "g", field: "protein", periods: ["daily"], defaultPeriod: "daily", defaultTarget: 100, direction: "atLeast" },
  water: { label: "Water", unit: "ml", field: "waterMl", periods: ["daily"], defaultPeriod: "daily", defaultTarget: 2000, direction: "atLeast" },
  sleep: { label: "Sleep", unit: "h", field: "sleepHours", periods: ["daily"], defaultPeriod: "daily", defaultTarget: 8, direction: "atLeast" },
  mindfulMinutes: { label: "Mindful minutes", unit: "min", field: "mindfulMinutes", periods: ["daily", "weekly"], defaultPeriod: "weekly", defaultTarget: 30, direction: "atLeast" },
  checkIns: { label: "Mood check-ins", unit: "check-ins", field: "checkIns", periods: ["weekly"], defaultPeriod: "weekly", defaultTarget: 5, direction: "atLeast" },
  weight: { label: "Target weight", unit: "kg", field: "weightKg", periods: ["once"], defaultPeriod: "once", defaultTarget: null, direction: "auto" },
};

export const GOAL_METRIC_KEYS = Object.keys(GOAL_METRICS);

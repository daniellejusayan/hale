import { User, Workout, MealEntry, DailyLog, MoodEntry, MindfulSession, Goal, Reminder, Notification } from "../models/index.js";
import { foodById } from "../data/foods.js";
import { addDays, weekday, todayUTC } from "../lib/dates.js";
import { round } from "../lib/round.js";
import { estimateCalories } from "./calories.js";
import { applyAutoTargets } from "./nutrition.js";

// Small seeded random generator so the demo data looks the same every time.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_PROFILE = {
  sex: "female",
  birthDate: new Date("1998-04-12T00:00:00Z"),
  heightCm: 165,
  weightKg: 66.4,
  activityLevel: "light",
  goal: "lose",
  targetWeightKg: 62,
  favoriteActivities: ["running", "yoga", "strength"],
};

const MENUS = {
  breakfast: [[["oats", 1], ["banana", 1], ["milk-2", 0.5]], [["greek-yogurt", 1], ["blueberries", 0.5], ["almonds", 0.5]], [["egg-boiled", 2], ["wholewheat-bread", 2], ["coffee", 1]], [["oats", 1], ["peanut-butter", 0.5], ["coffee", 1]]],
  lunch: [[["pad-kra-pao", 1]], [["khao-man-gai", 1]], [["som-tam", 1], ["sticky-rice", 1], ["chicken-breast", 1]], [["chicken-breast", 1.2], ["brown-rice", 1], ["broccoli", 1]], [["pad-thai", 1]], [["tom-yum", 1], ["jasmine-rice", 1]]],
  dinner: [[["salmon", 1.2], ["sweet-potato", 1], ["broccoli", 1]], [["green-curry", 1], ["jasmine-rice", 1]], [["tofu-firm", 1.5], ["quinoa", 1], ["spinach", 2]], [["larb-gai", 1], ["sticky-rice", 1], ["cucumber", 1]], [["chicken-adobo", 1], ["jasmine-rice", 1]], [["lentils", 1], ["garden-salad", 1], ["olive-oil", 0.5]]],
  snack: [[["apple", 1]], [["almonds", 1]], [["thai-iced-tea", 1]], [["dark-chocolate", 0.5]], [["mango", 1]], [["greek-yogurt", 1]]],
};

const NOTES = [
  "Long day at uni, but the evening run cleared my head.",
  "Slept badly — too much coffee after 4 pm.",
  "Great yoga class. Felt calm all evening.",
  "Presentation went well! Celebrated with friends.",
  "A bit anxious about deadlines. Breathing exercise helped.",
  "Cooked dinner at home and felt proud of it.",
];
const GRATITUDE = ["A sunny walk", "Dinner with family", "Finishing my assignment", "Good coffee", "A friend checking in"];
const TAGS = ["work", "study", "family", "friends", "exercise", "sleep", "relaxed", "busy"];

function entry(user, day, mealType, foodKey, servings) {
  const f = foodById.get(`b:${foodKey}`);
  const nutrients = Object.fromEntries(Object.entries(f.nutrients).map(([k, v]) => [k, round(v * servings, 1)]));
  return { user, day, mealType, name: f.name, source: "builtin", foodId: f.id, servings, servingLabel: f.serving.label, nutrients };
}

/** Fills an account with ~30 days of realistic sample data ending on `today`. */
export async function seedDemoData(userId, { today = todayUTC(), days = 30, seed = 7 } = {}) {
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const between = (min, max) => min + r() * (max - min);
  const user = userId;

  const workouts = [], meals = [], logs = [], moods = [], mindful = [];
  let weight = 68.6;

  for (let i = days - 1; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    const wd = weekday(day);
    const isToday = i === 0;

    // Workouts: run Mon, strength Wed, yoga Thu, long ride or hike Sat (sometimes skipped).
    const plan = { 1: ["running", "moderate", 35, 5.6], 3: ["strength", "moderate", 45], 4: ["yoga", "light", 30], 6: [r() > 0.5 ? "cycling" : "hiking", "moderate", 70, r() > 0.5 ? 20 : 9] }[wd];
    let active = false;
    if (plan && r() > 0.15 && !isToday) {
      const [type, intensity, base, dist] = plan;
      const durationMin = Math.round(base + between(-5, 10));
      const w = { user, day, type, intensity, durationMin, calories: estimateCalories({ type, intensity, durationMin, weightKg: weight }), caloriesEstimated: true };
      if (dist) w.distanceKm = round(dist * (durationMin / base), 1);
      if (type === "strength") w.exercises = [{ name: "Squats", sets: 3, reps: 10, weightKg: 30 }, { name: "Push-ups", sets: 3, reps: 12 }, { name: "Dumbbell rows", sets: 3, reps: 10, weightKg: 10 }];
      if (type === "running") w.title = "Evening run";
      workouts.push(w);
      active = true;
    }

    // Daily log (weight on most mornings, trending down slowly).
    weight -= 0.07 + between(-0.05, 0.05);
    const sleepHours = round(between(5.8, 8.4), 1);
    const log = {
      user, day,
      steps: Math.round(between(4500, 8000) + (active ? between(2500, 5000) : 0)),
      waterMl: Math.round(between(5, 11)) * 250,
      sleepHours,
      sleepQuality: Math.max(1, Math.min(5, Math.round(sleepHours - 3 + between(-1, 1)))),
    };
    if (r() > 0.3 || i === 0) log.weightKg = round(weight + between(-0.3, 0.3), 1);
    if (isToday) { log.steps = 3200; log.waterMl = 1000; }
    logs.push(log);

    // Meals for ~90% of days (today: breakfast and lunch only).
    if (r() > 0.1 || isToday) {
      const types = isToday ? ["breakfast", "lunch"] : ["breakfast", "lunch", "dinner", ...(r() > 0.4 ? ["snack"] : [])];
      for (const mealType of types) for (const [food, servings] of pick(MENUS[mealType])) meals.push(entry(user, day, mealType, food, servings));
    }

    // Mood check-in on ~80% of days, loosely linked to sleep.
    if (r() > 0.2 && !isToday) {
      const mood = Math.max(1, Math.min(5, Math.round(2.6 + (sleepHours - 6.5) * 0.6 + between(-1, 1.2))));
      const m = { user, day, mood, stress: Math.max(1, Math.min(5, Math.round(between(1.5, 4.4)))), energy: Math.max(1, Math.min(5, Math.round(mood + between(-1, 1)))), tags: [pick(TAGS)] };
      if (r() > 0.6) m.note = pick(NOTES);
      if (r() > 0.7) m.gratitude = [pick(GRATITUDE)];
      moods.push(m);
    }

    if (r() > 0.55 && !isToday) mindful.push({ user, day, technique: pick(["box", "478", "coherent"]), durationSec: pick([120, 180, 240, 300]) });
  }

  const finalWeight = logs.filter((l) => l.weightKg).at(-1)?.weightKg ?? weight;
  await Promise.all([
    Workout.insertMany(workouts),
    MealEntry.insertMany(meals),
    DailyLog.insertMany(logs),
    MoodEntry.insertMany(moods),
    MindfulSession.insertMany(mindful),
    Goal.insertMany([
      { user, metric: "steps", title: "Walk 8,000 steps", period: "daily", target: 8000, direction: "atLeast" },
      { user, metric: "workouts", title: "Work out 4 times", period: "weekly", target: 4, direction: "atLeast" },
      { user, metric: "activeMinutes", title: "150 active minutes", period: "weekly", target: 150, direction: "atLeast" },
      { user, metric: "water", title: "Drink 2 L of water", period: "daily", target: 2000, direction: "atLeast" },
      { user, metric: "checkIns", title: "Check in 5 times", period: "weekly", target: 5, direction: "atLeast" },
      { user, metric: "weight", title: "Reach 62 kg", period: "once", target: 62, direction: "down", startValue: 68.6 },
    ]),
    Reminder.insertMany([
      { user, title: "Drink a glass of water", type: "water", time: "10:00", days: [1, 2, 3, 4, 5] },
      { user, title: "Evening workout", type: "workout", time: "18:00", days: [1, 3, 6] },
      { user, title: "How was your day?", type: "checkin", time: "21:00" },
      { user, title: "Wind down for bed", type: "sleep", time: "22:30" },
    ]),
    Notification.insertMany([
      { user, type: "system", title: "Welcome to the Hale demo", body: "This account is filled with 30 days of sample data. Explore freely — it's deleted after 24 hours.", link: "/dashboard" },
      { user, type: "achievement", title: "Goal reached: Check in 5 times", body: "You hit 5 check-ins last week. Keep the streak going!", link: "/goals", read: true },
    ]),
  ]);

  const u = await User.findById(userId);
  if (u) {
    u.profile.weightKg = finalWeight;
    applyAutoTargets(u);
    await u.save();
  }
  return { workouts: workouts.length, meals: meals.length, logs: logs.length, moods: moods.length, mindful: mindful.length };
}

import { activityByKey } from "../data/activities.js";
import { addDays } from "../lib/dates.js";
import { round } from "../lib/round.js";
import { avg, sum, loggingStreak } from "./stats.js";
import { bmiOf, healthyWeightRange, HEALTHY_BMI, minCaloriesFor } from "./health.js";

const fmt = (n) => Math.round(n).toLocaleString("en-US");

/**
 * Rule-based recommendations. Each rule looks at the last 1–2 weeks of data and,
 * when it applies, returns a short card with an optional action.
 * `rows` must be the daily series for the last 14 days, ending today.
 */
export function buildInsights({ user, rows, goals = [] }) {
  const today = rows[rows.length - 1]?.day;
  const targets = user.targets || {};
  const profile = user.profile || {};
  const goal = profile.goal || "maintain";
  const favorite = (profile.favoriteActivities || []).find((a) => a !== "strength") || "walking";
  const favLabel = (activityByKey[favorite]?.label || "Walking").toLowerCase();

  const last7 = rows.filter((r) => r.day > addDays(today, -7)); // includes today
  const prev7 = rows.filter((r) => r.day >= addDays(today, -7) && r.day < today); // full past days only
  const insights = [];
  const add = (card) => insights.push(card);

  // ---------- Health and safety (shown first, with or without logged data) ----------
  const bmi = bmiOf(profile);
  if (bmi != null && bmi < HEALTHY_BMI.min) {
    const range = healthyWeightRange(profile.heightCm);
    add({ id: "underweight", category: "general", tone: "caution", title: "Your weight is below the healthy range", body: `Your BMI is ${bmi}; a healthy range for your height is about ${range.min}–${range.max} kg (BMI ${HEALTHY_BMI.min}–${HEALTHY_BMI.max}). Hale won't set a calorie cut. Regular balanced meals help, and if you're losing weight without trying, please see a doctor.`, action: { label: "Review your profile", to: "/settings" } });
  }
  const floor = minCaloriesFor(profile.sex);
  if (targets.mode === "custom" && targets.calories && targets.calories < floor) {
    add({ id: "calories-target-low", category: "nutrition", tone: "caution", title: "Your calorie target is very low", body: `Your own target is ${fmt(targets.calories)} kcal a day, under the ${fmt(floor)} kcal usually considered the minimum without medical supervision. Eating this little can cost muscle, energy and nutrients.`, action: { label: "Use recommended targets", to: "/nutrition?targets=1" } });
  }
  if ((profile.considerations ?? []).length) {
    add({ id: "health-consideration", category: "general", tone: "suggestion", title: "Check your targets with your doctor", body: "You told us you're pregnant, breastfeeding or managing a health condition, so Hale skips calorie cuts and uses moderate protein. Your doctor or a dietitian can give you targets that fit you." });
  }

  if (!rows.some((r) => r.logged)) {
    add({ id: "start-workout", category: "fitness", tone: "suggestion", title: "Log your first workout", body: "Any movement counts — a 15-minute walk is a great start.", action: { label: "Log a workout", to: "/fitness?new=1" } });
    add({ id: "start-meals", category: "nutrition", tone: "suggestion", title: "Track a day of meals", body: "Logging one normal day shows you where your calories and protein come from.", action: { label: "Add food", to: "/nutrition?add=1" } });
    add({ id: "start-checkin", category: "mind", tone: "suggestion", title: "Check in with yourself", body: "A 30-second mood check-in helps you spot patterns between sleep, stress and energy.", action: { label: "Check in", to: "/mind" } });
    return insights;
  }

  // ---------- Activity ----------
  const minutes = sum(last7, "activeMinutes");
  const vigorous = sum(last7, "vigorousMinutes");
  const equivalent = minutes + vigorous; // WHO: 1 vigorous minute ≈ 2 moderate minutes
  const sessions = sum(last7, "workouts");
  const weeklyTarget = targets.activeMinutes || 150;
  if (equivalent >= weeklyTarget) {
    add({ id: "activity-met", category: "fitness", tone: "positive", title: "Weekly activity target reached", body: `${fmt(equivalent)} active minutes in the last 7 days (vigorous minutes count double). The WHO recommends 150–300 minutes of moderate activity a week.` });
  } else if (sessions === 0) {
    add({ id: "activity-none", category: "fitness", tone: "suggestion", title: "Time to move a little", body: `No workouts in the last 7 days. Ease back in with 20 minutes of ${favLabel} — short sessions still count.`, action: { label: "Log a workout", to: "/fitness?new=1" } });
  } else {
    const remaining = weeklyTarget - equivalent;
    add({ id: "activity-gap", category: "fitness", tone: "suggestion", title: `${fmt(remaining)} minutes to your weekly target`, body: `You've done ${fmt(equivalent)} of ${fmt(weeklyTarget)} active minutes in the last 7 days. ${remaining <= 40 ? "One more session" : "Two short sessions"} of ${favLabel} would close the gap.`, action: { label: "Plan a workout", to: "/fitness?new=1" } });
  }

  const strength = sum(last7, "strengthSessions");
  if (sessions >= 2 && strength < 2) {
    add({ id: "strength", category: "fitness", tone: "suggestion", title: "Add strength training", body: `${strength === 0 ? "No strength sessions" : "Only 1 strength session"} in the last 7 days. Muscle-strengthening on 2 or more days a week protects joints, bones and metabolism — bodyweight squats, push-ups and rows are enough.`, action: { label: "Log strength training", to: "/fitness?new=strength" } });
  }

  const types14 = new Set(rows.flatMap((r) => r.workoutTypes));
  if (sum(rows, "workouts") >= 4 && types14.size === 1) {
    const only = [...types14][0];
    const idea = only === "yoga" ? "a brisk walk or bike ride" : only === "strength" ? "some cardio like cycling" : "yoga or mobility work";
    add({ id: "variety", category: "fitness", tone: "suggestion", title: "Mix up your routine", body: `Every workout in the last two weeks was ${activityByKey[only]?.label.toLowerCase() || only}. Try ${idea} to train different muscles and lower injury risk.` });
  }

  // ---------- Nutrition (past full days with food logged) ----------
  const fed = prev7.filter((r) => r.mealEntries > 0);
  if (fed.length >= 3) {
    const lowProteinDays = fed.filter((r) => r.protein < 0.8 * (targets.protein || 0)).length;
    if (targets.protein && lowProteinDays >= 3) {
      add({ id: "protein", category: "nutrition", tone: "suggestion", title: "Protein is running low", body: `You were under 80% of your ${fmt(targets.protein)} g protein target on ${lowProteinDays} of ${fed.length} logged days. Easy boosts: Greek yogurt (17 g), a chicken breast (31 g per 100 g), firm tofu (17 g per 100 g) or 2 eggs (13 g).`, action: { label: "Open nutrition", to: "/nutrition" } });
    }

    const kcal = avg(fed, "calories");
    const target = targets.calories;
    if (kcal !== null && kcal < 1200) {
      add({ id: "calories-low", category: "nutrition", tone: "caution", title: "Your logged intake is very low", body: `Logged days average ${fmt(kcal)} kcal. If that's accurate, add a balanced meal or snack — eating too little can leave you tired and make progress harder. If you just skipped logging some meals, ignore this.` });
    } else if (kcal !== null && target) {
      const diff = kcal - target;
      if (goal === "lose" && diff > target * 0.1) {
        add({ id: "calories-high", category: "nutrition", tone: "suggestion", title: "Calories above your weight-loss target", body: `Logged days average ${fmt(kcal)} kcal, about ${fmt(diff)} over your ${fmt(target)} kcal target. Swapping one sugary drink or fried side a day is often enough.` });
      } else if (goal === "gain" && -diff > target * 0.1) {
        add({ id: "calories-low-gain", category: "nutrition", tone: "suggestion", title: "Eat a bit more to build muscle", body: `Logged days average ${fmt(kcal)} kcal, about ${fmt(-diff)} under your ${fmt(target)} kcal target. Add a snack such as peanut butter toast or a yogurt with fruit.` });
      } else if (Math.abs(diff) <= target * 0.1) {
        add({ id: "calories-on-target", category: "nutrition", tone: "positive", title: "Calories on target", body: `Your logged days average ${fmt(kcal)} kcal — within 10% of your ${fmt(target)} kcal target.` });
      }
    }

    const fiber = avg(fed, "fiber");
    if (fiber !== null && targets.fiber && fiber < targets.fiber * 0.7) {
      add({ id: "fiber", category: "nutrition", tone: "suggestion", title: "More fiber would help", body: `You average ${round(fiber)} g of fiber a day against a ${fmt(targets.fiber)} g target. Beans, lentils, oats, guava and whole grains are rich sources.` });
    }

    const sodium = avg(fed, "sodium");
    const sodiumLimit = targets.sodium || 2300;
    if (sodium !== null && sodium > sodiumLimit) {
      add({ id: "sodium", category: "nutrition", tone: "caution", title: "Sodium is above the daily limit", body: `Logged days average ${fmt(sodium)} mg of sodium (limit ${fmt(sodiumLimit)} mg). Soups, instant noodles and sauces add up fast — ask for less sauce or skip the broth.` });
    }
  }

  // ---------- Hydration ----------
  const waterDays = last7.filter((r) => typeof r.waterMl === "number");
  if (waterDays.length >= 3 && targets.water) {
    const water = avg(waterDays, "waterMl");
    if (water < targets.water * 0.7) {
      add({ id: "water", category: "hydration", tone: "suggestion", title: "Drink a little more water", body: `You average ${fmt(water)} ml a day against your ${fmt(targets.water)} ml target. A reminder every few hours makes it automatic.`, action: { label: "Add a water reminder", to: "/goals?reminder=water" } });
    }
  }

  // ---------- Sleep ----------
  const sleepDays = last7.filter((r) => typeof r.sleepHours === "number");
  if (sleepDays.length >= 3) {
    const sleep = avg(sleepDays, "sleepHours");
    if (sleep < 7) {
      add({ id: "sleep-low", category: "sleep", tone: "suggestion", title: "Aim for 7 or more hours of sleep", body: `You're averaging ${round(sleep, 1)} hours. Adults need at least 7. Try a fixed wake-up time, no caffeine after mid-afternoon and screens off 30 minutes before bed.`, action: { label: "Set a bedtime reminder", to: "/goals?reminder=sleep" } });
    } else {
      add({ id: "sleep-good", category: "sleep", tone: "positive", title: "Solid sleep this week", body: `You're averaging ${round(sleep, 1)} hours a night. Consistent sleep supports recovery, mood and appetite control.` });
    }
  }

  // ---------- Mind ----------
  // Feeling low on most days for two weeks is the usual point to suggest professional support.
  const checkIns14 = rows.filter((r) => typeof r.mood === "number");
  const lowDays = checkIns14.filter((r) => r.mood <= 2).length;
  if (lowDays >= 5 && lowDays >= checkIns14.length / 2) {
    add({ id: "low-mood", category: "mind", tone: "caution", title: "You've felt low a lot lately", body: `Your mood was low or awful on ${lowDays} of the ${checkIns14.length} days you checked in over the last two weeks. That's hard, and you don't have to handle it alone. Talking to a doctor, counsellor or someone you trust can really help. If you ever think about harming yourself, call your local emergency number or find a free helpline at findahelpline.com.`, action: { label: "Find a helpline", href: "https://findahelpline.com" } });
  }
  const moodDays = last7.filter((r) => typeof r.mood === "number");
  const stress = avg(last7.filter((r) => typeof r.stress === "number"), "stress");
  const mood = avg(moodDays, "mood");
  if (moodDays.length >= 2 && ((stress !== null && stress >= 3.5) || (mood !== null && mood <= 2.5))) {
    add({ id: "stress", category: "mind", tone: "suggestion", title: "Take a breathing break", body: "Your recent check-ins show high stress or low mood. A 3-minute breathing exercise can calm your body. If you've felt this way for a while, talking to someone you trust or a professional really helps.", action: { label: "Start breathing", to: "/mind?breathe=1" } });
  } else if (mood !== null && mood >= 4 && moodDays.length >= 3) {
    add({ id: "mood-good", category: "mind", tone: "positive", title: "Your mood is trending up", body: `Your mood averaged ${round(mood, 1)} out of 5 this week. Notice what's helping and keep it in your routine.` });
  }
  const lastCheckIn = [...rows].reverse().find((r) => r.checkIns > 0);
  if (!lastCheckIn || lastCheckIn.day <= addDays(today, -3)) {
    const body = lastCheckIn
      ? "It's been a few days since your last check-in. Logging mood, stress and energy takes 30 seconds."
      : "Try a 30-second mood check-in. Over time you'll see how sleep, exercise and food affect how you feel.";
    add({ id: "checkin", category: "mind", tone: "suggestion", title: "How are you feeling?", body, action: { label: "Check in", to: "/mind" } });
  }

  // ---------- Steps ----------
  const stepDays = last7.filter((r) => typeof r.steps === "number");
  if (stepDays.length >= 3) {
    const steps = avg(stepDays, "steps");
    if (targets.steps && steps >= targets.steps) {
      add({ id: "steps-good", category: "fitness", tone: "positive", title: "Step target smashed", body: `You average ${fmt(steps)} steps a day — above your ${fmt(targets.steps)} target.` });
    } else if (steps < 5000) {
      add({ id: "steps-low", category: "fitness", tone: "suggestion", title: "Add 1,000 steps a day", body: `You average ${fmt(steps)} steps. A 10-minute walk after lunch adds about 1,000 steps — small, repeatable wins work best.` });
    }
  }

  // ---------- Weight trend ----------
  const weights = rows.filter((r) => typeof r.weightKg === "number");
  if (weights.length >= 2 && goal === "lose") {
    const first = weights[0], last = weights[weights.length - 1];
    const days = Math.max(1, (Date.parse(last.day) - Date.parse(first.day)) / 86400000);
    const perWeek = ((last.weightKg - first.weightKg) / days) * 7;
    if (days >= 7 && perWeek < -1) {
      add({ id: "weight-fast", category: "nutrition", tone: "caution", title: "Losing weight quickly", body: `You're down about ${round(-perWeek, 1)} kg per week. Health agencies such as the CDC suggest about 0.5–1 kg (1–2 lb) a week, which is easier to keep off. Make sure you're eating enough protein and calories.` });
    }
  }

  // ---------- Streaks & goals ----------
  const streak = loggingStreak(rows);
  if (streak >= 5) {
    add({ id: "streak", category: "general", tone: "positive", title: `${streak}-day logging streak`, body: "Consistency beats perfection. Keep showing up!" });
  }
  const almost = goals.find((g) => g.active && g.period === "weekly" && !g.met && g.percent >= 75);
  if (almost) {
    add({ id: `goal-${almost.id}`, category: "general", tone: "suggestion", title: `Almost there: ${almost.title || almost.label}`, body: `You're at ${almost.percent}% of this week's goal (${fmt(almost.current)} of ${fmt(almost.target)} ${almost.unit}).`, action: { label: "View goals", to: "/goals" } });
  }

  // Cautions first, then suggestions by importance, then wins.
  // At most 3 cards per category and 8 in total, so the list stays varied and short.
  const order = { caution: 0, suggestion: 1, positive: 2 };
  const sorted = insights.sort((a, b) => order[a.tone] - order[b.tone] || priority(a) - priority(b));
  const perCategory = {};
  return sorted.filter((c) => (perCategory[c.category] = (perCategory[c.category] || 0) + 1) <= 3).slice(0, 8);
}

// Lower number = shown earlier within the same tone.
const PRIORITY = {
  "low-mood": 0, underweight: 1,
  "weight-fast": 1, "calories-low": 1, sodium: 2,
  stress: 1, "activity-none": 2, "sleep-low": 2, protein: 3, "activity-gap": 3, water: 3,
  strength: 4, "calories-high": 4, "calories-low-gain": 4, checkin: 5, "steps-low": 5, fiber: 5, variety: 6,
};
function priority(card) {
  return PRIORITY[card.id] ?? (card.id.startsWith("goal-") ? 4 : 5);
}

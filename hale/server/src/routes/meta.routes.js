import { Router } from "express";
import mongoose from "mongoose";
import { env, coachEnabled } from "../config/env.js";
import { ACTIVITIES, INTENSITIES } from "../data/activities.js";
import { NUTRIENTS, MEAL_TYPES } from "../data/nutrients.js";
import { FOOD_CATEGORIES } from "../data/foods.js";
import { GOAL_METRICS } from "../data/goalMetrics.js";
import { MOOD_TAGS } from "../models/MoodEntry.js";
import { BREATHING_TECHNIQUES } from "../models/MindfulSession.js";
import { REMINDER_TYPES } from "../models/Reminder.js";
import { ACTIVITY_LEVELS, NUTRITION_GOALS } from "../models/User.js";
import { ACTIVITY_FACTORS, GOAL_ADJUSTMENT } from "../services/nutrition.js";
import { HEALTHY_BMI, MIN_CALORIES, CONSIDERATIONS } from "../services/health.js";

const router = Router();

// Health check for the host (and used by the app to wake a sleeping free server).
router.get("/health", (_req, res) => {
  res.json({ ok: true, db: mongoose.connection.readyState === 1 ? "connected" : "disconnected", time: new Date().toISOString() });
});

// Static lists the front end needs (one source of truth for both sides).
router.get("/meta", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json({
    activities: ACTIVITIES,
    intensities: INTENSITIES,
    nutrients: NUTRIENTS,
    mealTypes: MEAL_TYPES,
    foodCategories: FOOD_CATEGORIES,
    goalMetrics: GOAL_METRICS,
    moodTags: MOOD_TAGS,
    breathing: BREATHING_TECHNIQUES,
    reminderTypes: REMINDER_TYPES,
    activityLevels: ACTIVITY_LEVELS.map((key) => ({ key, factor: ACTIVITY_FACTORS[key] })),
    nutritionGoals: NUTRITION_GOALS.map((key) => ({ key, adjustment: GOAL_ADJUSTMENT[key] })),
    health: { healthyBmi: HEALTHY_BMI, minCalories: MIN_CALORIES, considerations: CONSIDERATIONS },
    // The meal estimate uses the same AI provider as the coach.
    features: { coach: coachEnabled, mealEstimate: coachEnabled, demo: env.DEMO_ENABLED },
  });
});

export default router;

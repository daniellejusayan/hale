import { Router } from "express";
import { z } from "zod";
import { validate, zNum } from "../middleware/validate.js";
import { ACTIVITY_TYPES } from "../data/activities.js";
import { ACTIVITY_LEVELS, NUTRITION_GOALS } from "../models/User.js";
import { CONSIDERATIONS } from "../services/health.js";
import { passwordRule } from "./auth.routes.js";
import * as users from "../controllers/users.controller.js";

// Hale is for adults: the calorie formulas (Mifflin-St Jeor, a 500 kcal deficit)
// are adult formulas, and AI providers such as Gemini don't allow apps for under-18s.
export const MIN_AGE = 18;
const yearsAgo = (n) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  return d;
};

const birthDate = z.coerce
  .date()
  .refine((d) => d < new Date() && d.getUTCFullYear() >= 1900, "Enter a real birth date")
  .refine((d) => d <= yearsAgo(MIN_AGE), `You must be at least ${MIN_AGE} to use Hale`);

const profile = z
  .object({
    sex: z.enum(["female", "male", "other"]).nullable(),
    birthDate: birthDate.nullable(),
    heightCm: zNum(90, 250).nullable(),
    weightKg: zNum(25, 350).nullable(),
    activityLevel: z.enum(ACTIVITY_LEVELS),
    goal: z.enum(NUTRITION_GOALS),
    targetWeightKg: zNum(25, 350).nullable(),
    favoriteActivities: z.array(z.enum(ACTIVITY_TYPES)).max(ACTIVITY_TYPES.length),
    considerations: z.array(z.enum(CONSIDERATIONS)).max(CONSIDERATIONS.length),
  })
  .partial()
  .strict();

const preferences = z
  .object({
    units: z.enum(["metric", "imperial"]),
    theme: z.enum(["system", "light", "dark"]),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]),
    notifications: z.object({ reminders: z.boolean(), achievements: z.boolean(), browser: z.boolean() }).partial().strict(),
  })
  .partial()
  .strict();

const updateMeBody = z
  .object({ name: z.string().trim().min(1).max(60), profile, preferences, onboarded: z.boolean() })
  .partial()
  .strict();

const targetsBody = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("auto") }).strict(),
  z
    .object({
      mode: z.literal("custom"),
      calories: zNum(800, 8000),
      protein: zNum(0, 600),
      carbs: zNum(0, 1200),
      fat: zNum(0, 400),
      fiber: zNum(0, 150),
      sodium: zNum(0, 10000),
      water: zNum(0, 10000),
      steps: zNum(0, 100000),
      sleep: zNum(0, 16),
      activeMinutes: zNum(0, 3000),
    })
    .partial({ calories: true, protein: true, carbs: true, fat: true, fiber: true, sodium: true, water: true, steps: true, sleep: true, activeMinutes: true })
    .strict(),
]);

const passwordBody = z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordRule }).strict();
const deleteBody = z.object({ password: z.string().max(200).optional() }).strict();

const router = Router();
router.patch("/me", validate({ body: updateMeBody }), users.updateMe);
router.get("/me/targets", users.getTargets);
router.put("/me/targets", validate({ body: targetsBody }), users.updateTargets);
router.put("/me/password", validate({ body: passwordBody }), users.changePassword);
// POST (not DELETE) because it carries the password in a body, which some proxies drop on DELETE.
router.post("/me/delete", validate({ body: deleteBody }), users.deleteMe);
router.get("/me/export", users.exportMe);

export default router;

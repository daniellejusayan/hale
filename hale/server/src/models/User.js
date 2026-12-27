import mongoose from "mongoose";
import { ACTIVITY_TYPES } from "../data/activities.js";
import { CONSIDERATIONS } from "../services/health.js";

const { Schema } = mongoose;

export const ACTIVITY_LEVELS = ["sedentary", "light", "moderate", "active", "very_active"];
export const NUTRITION_GOALS = ["lose", "maintain", "gain"];

const targetsSchema = new Schema(
  {
    mode: { type: String, enum: ["auto", "custom"], default: "auto" },
    calories: { type: Number, min: 800, max: 8000 },
    protein: { type: Number, min: 0, max: 600 },
    carbs: { type: Number, min: 0, max: 1200 },
    fat: { type: Number, min: 0, max: 400 },
    fiber: { type: Number, min: 0, max: 150 },
    sodium: { type: Number, min: 0, max: 10000 },
    water: { type: Number, min: 0, max: 10000 },
    steps: { type: Number, min: 0, max: 100000 },
    sleep: { type: Number, min: 0, max: 16 },
    activeMinutes: { type: Number, min: 0, max: 3000 },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // Never returned by queries unless explicitly requested with .select("+passwordHash").
    passwordHash: { type: String, required: true, select: false },
    // false = signed up but hasn't entered the emailed code yet. Accounts made before
    // verification existed (and demo accounts) have no value and count as verified.
    emailVerified: Boolean,
    verification: {
      type: new Schema({ codeHash: String, expiresAt: Date, attempts: { type: Number, default: 0 }, sentAt: Date }, { _id: false }),
      select: false,
    },
    profile: {
      sex: { type: String, enum: ["female", "male", "other"] },
      birthDate: Date,
      heightCm: { type: Number, min: 90, max: 250 },
      weightKg: { type: Number, min: 25, max: 350 },
      activityLevel: { type: String, enum: ACTIVITY_LEVELS, default: "light" },
      goal: { type: String, enum: NUTRITION_GOALS, default: "maintain" },
      targetWeightKg: { type: Number, min: 25, max: 350 },
      favoriteActivities: [{ type: String, enum: ACTIVITY_TYPES }],
      // Pregnancy, breastfeeding or a medical condition: no calorie cut, moderate protein.
      considerations: [{ type: String, enum: CONSIDERATIONS }],
    },
    targets: { type: targetsSchema, default: () => ({}) },
    preferences: {
      units: { type: String, enum: ["metric", "imperial"], default: "metric" },
      theme: { type: String, enum: ["system", "light", "dark"], default: "system" },
      weekStartsOn: { type: Number, enum: [0, 1], default: 1 },
      notifications: {
        reminders: { type: Boolean, default: true },
        achievements: { type: Boolean, default: true },
        browser: { type: Boolean, default: false },
      },
    },
    onboarded: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false, index: true },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        delete ret._id;
        delete ret.passwordHash;
        delete ret.verification;
        return ret;
      },
    },
  },
);

export const User = mongoose.model("User", userSchema);

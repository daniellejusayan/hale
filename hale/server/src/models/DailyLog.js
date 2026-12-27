import mongoose from "mongoose";
import { ownerField, dayField, toJSON } from "./shared.js";

const { Schema } = mongoose;

// One document per user per day for things measured once a day.
const dailyLogSchema = new Schema(
  {
    user: ownerField,
    day: dayField,
    steps: { type: Number, min: 0, max: 200000 },
    waterMl: { type: Number, min: 0, max: 20000 },
    weightKg: { type: Number, min: 25, max: 350 },
    sleepHours: { type: Number, min: 0, max: 24 },
    sleepQuality: { type: Number, min: 1, max: 5 },
  },
  { timestamps: true, toJSON },
);

// A user can have only one log per day.
dailyLogSchema.index({ user: 1, day: 1 }, { unique: true });

export const DailyLog = mongoose.model("DailyLog", dailyLogSchema);

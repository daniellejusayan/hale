import mongoose from "mongoose";
import { ownerField, dayField, toJSON } from "./shared.js";

const { Schema } = mongoose;

export const BREATHING_TECHNIQUES = ["box", "478", "coherent"];

// A completed breathing / mindfulness exercise.
const mindfulSessionSchema = new Schema(
  {
    user: ownerField,
    day: dayField,
    technique: { type: String, enum: BREATHING_TECHNIQUES, required: true },
    durationSec: { type: Number, min: 10, max: 7200, required: true },
  },
  { timestamps: true, toJSON },
);

mindfulSessionSchema.index({ user: 1, day: -1 });

export const MindfulSession = mongoose.model("MindfulSession", mindfulSessionSchema);

import mongoose from "mongoose";
import { ACTIVITY_TYPES, INTENSITIES } from "../data/activities.js";
import { ownerField, dayField, toJSON } from "./shared.js";

const { Schema } = mongoose;

const exerciseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    sets: { type: Number, min: 0, max: 100 },
    reps: { type: Number, min: 0, max: 1000 },
    weightKg: { type: Number, min: 0, max: 1000 },
  },
  { _id: false },
);

const workoutSchema = new Schema(
  {
    user: ownerField,
    day: dayField,
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    title: { type: String, trim: true, maxlength: 80 },
    durationMin: { type: Number, required: true, min: 1, max: 1440 },
    distanceKm: { type: Number, min: 0, max: 1000 },
    intensity: { type: String, enum: INTENSITIES, default: "moderate" },
    calories: { type: Number, min: 0, max: 20000, required: true },
    // true when the server estimated calories from MET values; false when the user typed them.
    caloriesEstimated: { type: Boolean, default: true },
    avgHeartRate: { type: Number, min: 30, max: 230 },
    exercises: { type: [exerciseSchema], default: undefined },
    notes: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true, toJSON },
);

workoutSchema.index({ user: 1, day: -1 });

export const Workout = mongoose.model("Workout", workoutSchema);

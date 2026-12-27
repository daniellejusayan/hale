import mongoose from "mongoose";
import { GOAL_METRIC_KEYS } from "../data/goalMetrics.js";
import { ownerField, toJSON } from "./shared.js";

const { Schema } = mongoose;

const goalSchema = new Schema(
  {
    user: ownerField,
    metric: { type: String, enum: GOAL_METRIC_KEYS, required: true },
    title: { type: String, trim: true, maxlength: 80 },
    period: { type: String, enum: ["daily", "weekly", "once"], required: true },
    target: { type: Number, required: true, min: 0, max: 1000000 },
    direction: { type: String, enum: ["atLeast", "atMost", "down", "up"], required: true },
    // Weight goals remember where the user started, to show % of the way there.
    startValue: { type: Number },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON },
);

goalSchema.index({ user: 1, active: 1 });

export const Goal = mongoose.model("Goal", goalSchema);

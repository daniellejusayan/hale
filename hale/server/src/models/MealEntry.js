import mongoose from "mongoose";
import { MEAL_TYPES } from "../data/nutrients.js";
import { ownerField, dayField, nutrientsSchema, toJSON } from "./shared.js";

const { Schema } = mongoose;

// One food the user ate. Nutrients are stored as eaten (already multiplied by
// servings and possibly edited by hand), so the log never changes if a food is
// edited or deleted later.
const mealEntrySchema = new Schema(
  {
    user: ownerField,
    day: dayField,
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    source: { type: String, enum: ["builtin", "custom", "manual", "estimate"], default: "manual" },
    foodId: { type: String, maxlength: 64 },
    servings: { type: Number, min: 0.05, max: 50, default: 1 },
    servingLabel: { type: String, trim: true, maxlength: 60 },
    nutrients: { type: nutrientsSchema, required: true },
  },
  { timestamps: true, toJSON },
);

mealEntrySchema.index({ user: 1, day: 1 });

export const MealEntry = mongoose.model("MealEntry", mealEntrySchema);

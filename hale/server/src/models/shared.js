import mongoose from "mongoose";
import { NUTRIENT_KEYS } from "../data/nutrients.js";
import { DAY_RE } from "../lib/dates.js";

const { Schema } = mongoose;

// Owner of a document. Every query filters on it, so users only ever see their own data.
export const ownerField = { type: Schema.Types.ObjectId, ref: "User", required: true, index: true };

// Calendar day in the user's local time, e.g. "2026-12-20".
export const dayField = { type: String, required: true, match: [DAY_RE, "Day must look like YYYY-MM-DD"] };

// calories, protein, carbs, fat, fiber, sugar, sodium, potassium, calcium, iron, vitaminC
export const nutrientsSchema = new Schema(
  Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, { type: Number, min: 0, max: 100000, default: 0 }])),
  { _id: false },
);

// Shared JSON output: expose `id`, hide Mongo internals.
export const toJSON = {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    delete ret._id;
    delete ret.user;
    return ret;
  },
};

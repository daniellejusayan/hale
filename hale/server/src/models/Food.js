import mongoose from "mongoose";
import { ownerField, nutrientsSchema, toJSON } from "./shared.js";

const { Schema } = mongoose;

// A custom food the user saved for reuse (built-in foods live in data/foods.js).
const foodSchema = new Schema(
  {
    user: ownerField,
    name: { type: String, required: true, trim: true, maxlength: 80 },
    brand: { type: String, trim: true, maxlength: 60 },
    category: { type: String, trim: true, maxlength: 40, default: "My foods" },
    serving: {
      amount: { type: Number, required: true, min: 0.01, max: 10000 },
      unit: { type: String, required: true, trim: true, maxlength: 20 },
      label: { type: String, trim: true, maxlength: 60 },
    },
    nutrients: { type: nutrientsSchema, required: true },
    favorite: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON },
);

foodSchema.index({ user: 1, name: 1 });

export const Food = mongoose.model("Food", foodSchema);

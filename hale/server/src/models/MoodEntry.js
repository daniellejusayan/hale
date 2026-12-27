import mongoose from "mongoose";
import { ownerField, dayField, toJSON } from "./shared.js";

const { Schema } = mongoose;

export const MOOD_TAGS = ["work", "study", "family", "friends", "exercise", "sleep", "health", "food", "money", "weather", "relaxed", "busy"];

const scale = { type: Number, min: 1, max: 5 };

// A mental-wellness check-in: how the user feels, plus an optional journal note.
const moodEntrySchema = new Schema(
  {
    user: ownerField,
    day: dayField,
    mood: { ...scale, required: true },
    stress: scale,
    energy: scale,
    tags: { type: [{ type: String, enum: MOOD_TAGS }], default: [] },
    note: { type: String, trim: true, maxlength: 2000 },
    gratitude: {
      type: [{ type: String, trim: true, maxlength: 140 }],
      default: [],
      validate: { validator: (v) => v.length <= 3, message: "Add up to 3 gratitude notes." },
    },
  },
  { timestamps: true, toJSON },
);

moodEntrySchema.index({ user: 1, day: -1 });

export const MoodEntry = mongoose.model("MoodEntry", moodEntrySchema);

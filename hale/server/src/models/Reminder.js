import mongoose from "mongoose";
import { ownerField, toJSON } from "./shared.js";

const { Schema } = mongoose;

export const REMINDER_TYPES = ["workout", "water", "meal", "checkin", "sleep", "custom"];

// A repeating reminder. The browser checks these every 30 seconds while the app
// is open and shows an in-app + system notification at the chosen local time.
const reminderSchema = new Schema(
  {
    user: ownerField,
    title: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: REMINDER_TYPES, default: "custom" },
    time: { type: String, required: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Time must look like HH:MM"] },
    // 0 = Sunday ... 6 = Saturday
    days: {
      type: [{ type: Number, min: 0, max: 6 }],
      default: [0, 1, 2, 3, 4, 5, 6],
      validate: { validator: (v) => v.length > 0, message: "Pick at least one day." },
    },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON },
);

export const Reminder = mongoose.model("Reminder", reminderSchema);

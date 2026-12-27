import mongoose from "mongoose";
import { ownerField, toJSON } from "./shared.js";

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: ownerField,
    type: { type: String, enum: ["reminder", "achievement", "insight", "system"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, trim: true, maxlength: 500 },
    link: { type: String, trim: true, maxlength: 200 },
    read: { type: Boolean, default: false },
    // Prevents duplicates, e.g. "goal:<id>:2026-W51" is only announced once.
    key: { type: String, maxlength: 120 },
  },
  { timestamps: true, toJSON },
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });
// MongoDB deletes notifications automatically 60 days after they were created.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

export const Notification = mongoose.model("Notification", notificationSchema);

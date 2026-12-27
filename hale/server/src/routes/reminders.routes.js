import { Router } from "express";
import { z } from "zod";
import { validate, idParams, zText } from "../middleware/validate.js";
import { REMINDER_TYPES } from "../models/Reminder.js";
import * as reminders from "../controllers/reminders.controller.js";

const fields = {
  title: zText(80).min(1, "Enter a title"),
  type: z.enum(REMINDER_TYPES),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 07:30"),
  days: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Pick at least one day")
    .max(7)
    .transform((d) => [...new Set(d)].sort((a, b) => a - b)),
  enabled: z.boolean(),
};
const createBody = z.object(fields).partial().required({ title: true, time: true }).strict();
const updateBody = z.object(fields).partial().strict();

const router = Router();
router.get("/", validate({ query: z.object({}) }), reminders.list);
router.post("/", validate({ body: createBody }), reminders.create);
router.patch("/:id", validate({ params: idParams, body: updateBody }), reminders.update);
router.delete("/:id", validate({ params: idParams }), reminders.remove);

export default router;

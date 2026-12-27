import { Router } from "express";
import { z } from "zod";
import { validate, idParams, rangeQuery, zDay, zText } from "../middleware/validate.js";
import { MOOD_TAGS } from "../models/MoodEntry.js";
import { BREATHING_TECHNIQUES } from "../models/MindfulSession.js";
import { mood, mindful } from "../controllers/mind.controller.js";

const scale = z.number().int().min(1).max(5);
const moodFields = {
  day: zDay,
  mood: scale,
  stress: scale.nullable(),
  energy: scale.nullable(),
  tags: z.array(z.enum(MOOD_TAGS)).max(MOOD_TAGS.length),
  note: zText(2000),
  gratitude: z.array(zText(140).min(1)).max(3),
};
const moodCreate = z.object(moodFields).partial().required({ day: true, mood: true }).strict();
const moodUpdate = z.object(moodFields).partial().strict();

const mindfulCreate = z
  .object({ day: zDay, technique: z.enum(BREATHING_TECHNIQUES), durationSec: z.number().int().min(10).max(7200) })
  .strict();

const listQuery = rangeQuery.and(z.object({ limit: z.coerce.number().int().min(1).max(500).optional() }));

const router = Router();
router.get("/mood", validate({ query: listQuery }), mood.list);
router.post("/mood", validate({ body: moodCreate }), mood.create);
router.patch("/mood/:id", validate({ params: idParams, body: moodUpdate }), mood.update);
router.delete("/mood/:id", validate({ params: idParams }), mood.remove);

router.get("/mindful", validate({ query: listQuery }), mindful.list);
router.post("/mindful", validate({ body: mindfulCreate }), mindful.create);
router.delete("/mindful/:id", validate({ params: idParams }), mindful.remove);

export default router;

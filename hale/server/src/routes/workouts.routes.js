import { Router } from "express";
import { z } from "zod";
import { validate, idParams, rangeQuery, zDay, zNum, zText } from "../middleware/validate.js";
import { ACTIVITY_TYPES, INTENSITIES } from "../data/activities.js";
import * as workouts from "../controllers/workouts.controller.js";

const exercise = z
  .object({ name: zText(60).min(1), sets: zNum(0, 100).optional(), reps: zNum(0, 1000).optional(), weightKg: zNum(0, 1000).optional() })
  .strict();

const fields = {
  day: zDay,
  type: z.enum(ACTIVITY_TYPES),
  title: zText(80),
  durationMin: zNum(1, 1440),
  distanceKm: zNum(0, 1000).nullable(),
  intensity: z.enum(INTENSITIES),
  calories: zNum(0, 20000).nullable(),
  avgHeartRate: zNum(30, 230).nullable(),
  exercises: z.array(exercise).max(30),
  notes: zText(1000),
};

const createBody = z
  .object(fields)
  .partial()
  .required({ day: true, type: true, durationMin: true })
  .strict();
const updateBody = z.object(fields).partial().strict();

const listQuery = rangeQuery.and(
  z.object({ type: z.enum(ACTIVITY_TYPES).optional(), limit: z.coerce.number().int().min(1).max(500).optional() }),
);
const estimateQuery = z.object({
  type: z.enum(ACTIVITY_TYPES),
  intensity: z.enum(INTENSITIES).default("moderate"),
  durationMin: z.coerce.number().min(1).max(1440),
});

const router = Router();
router.get("/", validate({ query: listQuery }), workouts.list);
router.get("/estimate", validate({ query: estimateQuery }), workouts.estimate);
router.get("/:id", validate({ params: idParams }), workouts.get);
router.post("/", validate({ body: createBody }), workouts.create);
router.patch("/:id", validate({ params: idParams, body: updateBody }), workouts.update);
router.delete("/:id", validate({ params: idParams }), workouts.remove);

export default router;

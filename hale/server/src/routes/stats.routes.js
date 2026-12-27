import { Router } from "express";
import { z } from "zod";
import { validate, rangeQuery, zDay } from "../middleware/validate.js";
import * as stats from "../controllers/stats.controller.js";

const router = Router();
router.get("/summary", validate({ query: z.object({ day: zDay.optional() }) }), stats.summary);
router.get("/trends", validate({ query: rangeQuery }), stats.trends);
router.get("/workouts", validate({ query: rangeQuery }), stats.workoutBreakdown);

export default router;

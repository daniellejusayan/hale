import { Router } from "express";
import { z } from "zod";
import { validate, idParams, zNum, zText } from "../middleware/validate.js";
import { GOAL_METRIC_KEYS } from "../data/goalMetrics.js";
import * as goals from "../controllers/goals.controller.js";

const createBody = z
  .object({
    metric: z.enum(GOAL_METRIC_KEYS),
    title: zText(80).optional(),
    period: z.enum(["daily", "weekly", "once"]).optional(),
    target: zNum(0.1, 1000000),
    active: z.boolean().optional(),
  })
  .strict(); // the controller checks that the period suits the metric (e.g. weight = "once")

const updateBody = z
  .object({ title: zText(80), period: z.enum(["daily", "weekly", "once"]), target: zNum(0.1, 1000000), active: z.boolean() })
  .partial()
  .strict();

const router = Router();
router.get("/", goals.list);
router.post("/", validate({ body: createBody }), goals.create);
router.post("/starter", goals.starter);
router.patch("/:id", validate({ params: idParams, body: updateBody }), goals.update);
router.delete("/:id", validate({ params: idParams }), goals.remove);

export default router;

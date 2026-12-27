import { Router } from "express";
import { z } from "zod";
import { validate, rangeQuery, zDay, zNum } from "../middleware/validate.js";
import * as daily from "../controllers/daily.controller.js";

const dayParams = z.object({ day: zDay });
const putBody = z
  .object({
    steps: zNum(0, 200000).int().nullable(),
    waterMl: zNum(0, 20000).nullable(),
    weightKg: zNum(25, 350).nullable(),
    sleepHours: zNum(0, 24).nullable(),
    sleepQuality: zNum(1, 5).int().nullable(),
  })
  .partial()
  .strict();
const incrementBody = z
  .object({ field: z.enum(["waterMl", "steps"]), amount: zNum(-20000, 20000).refine((n) => n !== 0, "Amount can't be 0") })
  .strict();

const router = Router();
router.get("/", validate({ query: rangeQuery }), daily.list);
router.get("/:day", validate({ params: dayParams }), daily.get);
router.put("/:day", validate({ params: dayParams, body: putBody }), daily.put);
router.post("/:day/increment", validate({ params: dayParams, body: incrementBody }), daily.increment);

export default router;

import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { coachLimiter } from "../middleware/rateLimits.js";
import * as insights from "../controllers/insights.controller.js";

const coachBody = z
  .object({
    message: z.string().trim().min(1, "Type a question").max(1000),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }).strict())
      .max(12)
      .default([]),
  })
  .strict();

const router = Router();
router.get("/", insights.list);
router.post("/coach", coachLimiter, validate({ body: coachBody }), insights.coach);

export default router;

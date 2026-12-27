import { Router } from "express";
import { z } from "zod";
import { validate, idParams, rangeQuery, zDay, zNum, zText } from "../middleware/validate.js";
import { MEAL_TYPES } from "../data/nutrients.js";
import { nutrientsInput } from "./foods.routes.js";
import { estimateLimiter } from "../middleware/rateLimits.js";
import * as meals from "../controllers/meals.controller.js";

const fields = {
  day: zDay,
  mealType: z.enum(MEAL_TYPES),
  name: zText(100).min(1, "Enter a food name"),
  source: z.enum(["builtin", "custom", "manual", "estimate"]),
  foodId: zText(64),
  servings: zNum(0.05, 50),
  servingLabel: zText(60),
  nutrients: nutrientsInput,
};
const createBody = z.object(fields).partial().required({ day: true, mealType: true, name: true, nutrients: true }).strict();
const updateBody = z.object(fields).partial().strict();
const listQuery = rangeQuery.and(z.object({ day: zDay.optional() }));
const estimateBody = z.object({ description: z.string().trim().min(2, "Describe what you ate").max(500) }).strict();
const copyBody = z.object({ fromDay: zDay, toDay: zDay, mealType: z.enum(MEAL_TYPES).optional() }).strict();

const router = Router();
router.get("/", validate({ query: listQuery }), meals.list);
router.post("/copy", validate({ body: copyBody }), meals.copy);
router.post("/estimate", estimateLimiter, validate({ body: estimateBody }), meals.estimate);
router.get("/:id", validate({ params: idParams }), meals.get);
router.post("/", validate({ body: createBody }), meals.create);
router.patch("/:id", validate({ params: idParams, body: updateBody }), meals.update);
router.delete("/:id", validate({ params: idParams }), meals.remove);

export default router;

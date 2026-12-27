import { Router } from "express";
import { z } from "zod";
import { validate, idParams, zNum, zText } from "../middleware/validate.js";
import { NUTRIENT_KEYS } from "../data/nutrients.js";
import { FOOD_CATEGORIES } from "../data/foods.js";
import * as foods from "../controllers/foods.controller.js";

// { calories, protein, ... } — every nutrient optional except calories.
export const nutrientsInput = z
  .object(Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, zNum(0, 100000)])))
  .partial()
  .required({ calories: true })
  .strict();

const serving = z.object({ amount: zNum(0.01, 10000), unit: zText(20).min(1), label: zText(60).optional() }).strict();

const fields = {
  name: zText(80).min(1, "Enter a name"),
  brand: zText(60),
  category: zText(40),
  serving,
  nutrients: nutrientsInput,
  favorite: z.boolean(),
};
const createBody = z.object(fields).partial().required({ name: true, serving: true, nutrients: true }).strict();
const updateBody = z.object(fields).partial().strict();

const searchQuery = z.object({
  q: z.string().max(80).optional(),
  category: z.enum([...FOOD_CATEGORIES, "My foods"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const router = Router();
router.get("/", validate({ query: searchQuery }), foods.search);
router.get("/custom", validate({ query: z.object({}) }), foods.listCustom);
router.post("/custom", validate({ body: createBody }), foods.createCustom);
router.patch("/custom/:id", validate({ params: idParams, body: updateBody }), foods.updateCustom);
router.delete("/custom/:id", validate({ params: idParams }), foods.removeCustom);

export default router;

import { Food } from "../models/index.js";
import { searchBuiltinFoods, FOOD_CATEGORIES } from "../data/foods.js";
import { ownedCrud } from "./crud.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const asResult = (doc) => ({ ...doc.toJSON(), source: "custom" });

/** GET /foods?q=&category= — the user's custom foods first, then built-in foods. */
export async function search(req, res) {
  const { q = "", category, limit = 30 } = req.valid.query;
  const filter = { user: req.user._id };
  if (q.trim()) filter.name = { $regex: escapeRegex(q.trim()), $options: "i" };
  if (category === "My foods") {
    const mine = await Food.find(filter).sort({ favorite: -1, name: 1 }).limit(limit);
    return res.json({ results: mine.map(asResult), categories: FOOD_CATEGORIES });
  }
  const [mine, builtin] = await Promise.all([
    category ? [] : Food.find(filter).sort({ favorite: -1, name: 1 }).limit(10),
    searchBuiltinFoods(q, category, limit),
  ]);
  res.json({ results: [...mine.map(asResult), ...builtin].slice(0, limit), categories: FOOD_CATEGORIES });
}

const crud = ownedCrud(Food, { sort: { favorite: -1, name: 1 } });
export const { list: listCustom, create: createCustom, update: updateCustom, remove: removeCustom } = crud;

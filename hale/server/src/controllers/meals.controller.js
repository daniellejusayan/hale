import { MealEntry } from "../models/index.js";
import { ownedCrud, dayRange } from "./crud.js";
import { checkGoals } from "./hooks.js";
import { HttpError } from "../lib/httpError.js";
import { estimateMeal } from "../services/mealEstimate.js";
import { CoachError } from "../services/coach.js";

const crud = ownedCrud(MealEntry, {
  sort: { day: 1, createdAt: 1 },
  listFilter: dayRange,
  maxList: 2000,
  afterWrite: checkGoals,
});

export const { list, get, create, update, remove } = crud;

/** POST /meals/copy — copy a day's entries (optionally one meal) to another day. */
export async function copy(req, res) {
  const { fromDay, toDay, mealType } = req.valid.body;
  const filter = { user: req.user._id, day: fromDay, ...(mealType ? { mealType } : {}) };
  const source = await MealEntry.find(filter).lean();
  const copies = source.map(({ _id, createdAt, updatedAt, __v, ...rest }) => ({ ...rest, day: toDay }));
  const created = copies.length ? await MealEntry.insertMany(copies) : [];
  await checkGoals(req);
  res.status(201).json(created);
}

/**
 * POST /meals/estimate — { description } → { items: [{ name, servingLabel, nutrients }], note }.
 * Nothing is saved: the user checks and edits the numbers, then logs the items they want.
 */
export async function estimate(req, res) {
  try {
    res.json(await estimateMeal(req.valid.body.description));
  } catch (err) {
    if (err instanceof CoachError) throw new HttpError(err.status, err.message);
    throw err;
  }
}

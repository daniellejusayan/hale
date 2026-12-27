import { MoodEntry, MindfulSession } from "../models/index.js";
import { ownedCrud, dayRange } from "./crud.js";
import { checkGoals } from "./hooks.js";

export const mood = ownedCrud(MoodEntry, {
  sort: { day: -1, createdAt: -1 },
  listFilter: dayRange,
  afterWrite: checkGoals,
});

export const mindful = ownedCrud(MindfulSession, {
  sort: { day: -1, createdAt: -1 },
  listFilter: dayRange,
  afterWrite: checkGoals,
});

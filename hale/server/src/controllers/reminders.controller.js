import { Reminder } from "../models/index.js";
import { ownedCrud } from "./crud.js";

export const { list, create, update, remove } = ownedCrud(Reminder, { sort: { time: 1, createdAt: 1 }, maxList: 100 });

import { z } from "zod";
import mongoose from "mongoose";
import { isValidDay } from "../lib/dates.js";

/**
 * Validates req.body / req.query / req.params with zod schemas.
 * The cleaned values are stored on req.valid (Express 5 makes req.query read-only).
 * Unknown fields are rejected or stripped, so users can't sneak in fields like "user".
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = req.valid || {};
    for (const part of ["params", "query", "body"]) {
      if (!schemas[part]) continue;
      req.valid[part] = schemas[part].parse(req[part] ?? {});
    }
    next();
  };
}

// Reusable field schemas
export const zDay = z.string().refine(isValidDay, "Use a real date in YYYY-MM-DD format");
export const zObjectId = z.string().refine((v) => mongoose.isValidObjectId(v) && /^[a-f\d]{24}$/i.test(v), "Invalid id");
export const idParams = z.object({ id: zObjectId });
export const zText = (max) => z.string().trim().max(max);
export const zNum = (min, max) => z.number().finite().min(min).max(max);
export const rangeQuery = z
  .object({ from: zDay.optional(), to: zDay.optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, "`from` must be before `to`");

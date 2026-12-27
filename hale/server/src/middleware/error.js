import { ZodError } from "zod";
import mongoose from "mongoose";
import { isProd } from "../config/env.js";
import { HttpError } from "../lib/httpError.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// One place that turns every error into a consistent JSON response:
// { error: "Human readable message", fields?: { fieldName: "problem" } }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }), ...(err.fields && { fields: err.fields }) });
  }
  if (err instanceof ZodError) {
    const fields = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    return res.status(400).json({ error: "Please check the highlighted fields.", fields });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ error: "Please check the highlighted fields.", fields });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid value for ${err.path}.` });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: "That already exists." });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "The request body is not valid JSON." });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "The request is too large." });
  }
  console.error(err);
  res.status(500).json({ error: isProd ? "Something went wrong on our side." : err.message || "Server error" });
}

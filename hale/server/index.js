// Entry point for Vercel, which runs the whole Express app as one serverless function.
// (Locally and on a normal server, `npm start` runs src/index.js instead.)
// Vercel looks for an index.js that imports express and default-exports the app.
import "./src/config/load-env.js";
import express from "express";
import mongoose from "mongoose";
import { env } from "./src/config/env.js";
import { connectDB } from "./src/config/db.js";
import { createApp } from "./src/app.js";

// One MongoDB connection per running instance, made on the first request and reused.
// If it fails, the next request tries again instead of the instance staying broken.
let connecting = null;
// Vercel pauses idle instances, which can drop the connection: then connect again.
const connectOnce = () => {
  if (connecting && mongoose.connection.readyState === 0) connecting = null;
  return (connecting ??= connectDB(env.MONGODB_URI).catch((err) => {
    connecting = null;
    throw err;
  }));
};

const app = express();
app.disable("x-powered-by");
app.use(async (_req, res, next) => {
  try {
    await connectOnce();
    next();
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    res.status(503).json({ error: "The database can't be reached right now. Please try again in a minute." });
  }
});
app.use(createApp());

export default app;

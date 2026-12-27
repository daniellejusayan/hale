import "./config/load-env.js"; // must be first: fills process.env from .env
import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { createApp } from "./app.js";

async function start() {
  await connectDB(env.MONGODB_URI);
  console.log("Connected to MongoDB");

  const server = createApp().listen(env.PORT, () => {
    console.log(`Hale API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  // Render sends SIGTERM before restarting: finish requests, then close the DB.
  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((err) => {
  console.error("Failed to start:", err.message);
  process.exit(1);
});

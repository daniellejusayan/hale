// Test setup: an in-memory MongoDB (downloaded automatically the first time)
// or the database in TEST_MONGODB_URI if you set one.
import crypto from "node:crypto";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET ||= "test-secret-that-is-long-enough-1234567890";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unused";
process.env.CLIENT_ORIGIN ||= "http://localhost:5173";

let mongod;

/** Starts a database, connects Mongoose and returns the Express app. */
export async function startTestApp() {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }
  // A fresh database per test file.
  const url = new URL(uri);
  url.pathname = `/hale_test_${crypto.randomBytes(4).toString("hex")}`;
  const { connectDB } = await import("../src/config/db.js");
  const { createApp } = await import("../src/app.js");
  await connectDB(url.toString());
  return createApp();
}

export async function stopTestApp() {
  const mongoose = (await import("mongoose")).default;
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

export const TODAY = "2026-12-20";

/** The verification code in the latest test email sent to `email`. */
export async function lastCodeFor(email) {
  const { outbox } = await import("../src/services/mailer.js");
  const mail = outbox.findLast((m) => m.to === email);
  return mail?.text.match(/\b(\d{6})\b/)?.[1];
}

/**
 * Registers a new user with a supertest agent (keeps the session cookie) and enters
 * the emailed code. Pass { verify: false } to stay unverified.
 */
export async function newUser(request, app, { verify = true, ...overrides } = {}) {
  const agent = request.agent(app);
  agent.set("X-Client-Day", TODAY);
  const n = crypto.randomBytes(3).toString("hex");
  const body = { name: "Test User", email: `user_${n}@example.com`, password: "secret123", ...overrides };
  let res = await agent.post("/api/auth/register").send(body).expect(201);
  if (verify) res = await agent.post("/api/auth/verify").send({ code: await lastCodeFor(body.email) }).expect(200);
  return { agent, user: res.body.user, credentials: body };
}

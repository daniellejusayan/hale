import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, lastCodeFor } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

const wrong = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

test("sign-up emails a 6-digit code and keeps the app locked until it is entered", async () => {
  const { agent, user, credentials } = await newUser(request, app, { verify: false });
  assert.equal(user.emailVerified, false);
  assert.equal(user.verification, undefined, "the code hash is never returned");
  const code = await lastCodeFor(credentials.email);
  assert.match(code, /^\d{6}$/);

  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.verification.sentTo, credentials.email);
  const blocked = await agent.get("/api/workouts").expect(403);
  assert.equal(blocked.body.code, "EMAIL_NOT_VERIFIED");
  await agent.patch("/api/users/me").send({ name: "X" }).expect(403);

  const ok = await agent.post("/api/auth/verify").send({ code }).expect(200);
  assert.equal(ok.body.user.emailVerified, true);
  await agent.get("/api/workouts").expect(200);
  // Logging in again later doesn't ask for a code.
  const again = request.agent(app);
  await again.post("/api/auth/login").send({ email: credentials.email, password: credentials.password }).expect(200);
  await again.get("/api/workouts").expect(200);
});

test("wrong codes count down and lock after 5 tries; a new code works", async () => {
  const { agent, credentials } = await newUser(request, app, { verify: false });
  const code = await lastCodeFor(credentials.email);
  const first = await agent.post("/api/auth/verify").send({ code: wrong(code) }).expect(400);
  assert.match(first.body.fields.code, /4 tries left/);
  for (let i = 0; i < 3; i++) await agent.post("/api/auth/verify").send({ code: wrong(code) }).expect(400);
  await agent.post("/api/auth/verify").send({ code: wrong(code) }).expect(429);
  // Even the right code is refused once the code is locked.
  await agent.post("/api/auth/verify").send({ code }).expect(429);
  await agent.post("/api/auth/verify").send({ code: "12ab56" }).expect(400);

  // Resend is refused inside the first minute...
  const soon = await agent.post("/api/auth/resend-code").expect(429);
  assert.match(soon.body.error, /wait \d+ seconds/);
  // ...and allowed after it.
  const { User } = await import("../src/models/index.js");
  await User.updateOne({ email: credentials.email }, { "verification.sentAt": new Date(Date.now() - 61_000) });
  await agent.post("/api/auth/resend-code").expect(200);
  const fresh = await lastCodeFor(credentials.email);
  await agent.post("/api/auth/verify").send({ code: fresh }).expect(200);
});

test("expired codes are refused", async () => {
  const { agent, credentials } = await newUser(request, app, { verify: false });
  const code = await lastCodeFor(credentials.email);
  const { User } = await import("../src/models/index.js");
  await User.updateOne({ email: credentials.email }, { "verification.expiresAt": new Date(Date.now() - 1000) });
  const res = await agent.post("/api/auth/verify").send({ code }).expect(400);
  assert.match(res.body.error, /expired/);
});

test("a stranger can't hold someone's email: old unverified sign-ups are replaced", async () => {
  const email = "owner@example.com";
  await request(app).post("/api/auth/register").send({ name: "Stranger", email, password: "secret123" }).expect(201);
  const { User } = await import("../src/models/index.js");
  await User.collection.updateOne({ email }, { $set: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } });
  const { agent } = await newUser(request, app, { email, name: "Owner" });
  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.user.name, "Owner");
  assert.equal(await User.countDocuments({ email }), 1);
});

test("demo accounts and verified users skip the code", async () => {
  const demo = request.agent(app);
  const res = await demo.post("/api/auth/demo").expect(201);
  assert.equal(res.body.user.emailVerified, true);
  await demo.get("/api/workouts").expect(200);
  const { agent } = await newUser(request, app);
  await agent.post("/api/auth/resend-code").expect(400);
});

test("a wrong email can be cancelled right away, freeing the address", async () => {
  const { agent, credentials } = await newUser(request, app, { verify: false });
  await agent.post("/api/auth/cancel-signup").expect(204);
  await agent.get("/api/auth/me").expect(401);
  await newUser(request, app, { email: credentials.email });
  // A verified account can't be removed this way.
  const { agent: verified } = await newUser(request, app);
  await verified.post("/api/auth/cancel-signup").expect(400);
});

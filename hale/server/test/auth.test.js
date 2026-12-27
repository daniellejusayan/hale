import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("register creates an account and sets a secure session cookie", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Dani", email: "Dani@Example.com", password: "secret123" })
    .expect(201);
  assert.equal(res.body.user.email, "dani@example.com", "email is stored in lowercase");
  assert.equal(res.body.user.passwordHash, undefined, "password hash is never returned");
  assert.ok(res.body.user.id);
  assert.equal(res.body.user.targets.mode, "auto");
  const cookie = res.headers["set-cookie"].join(";");
  assert.match(cookie, /hale_session=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
});

test("register rejects duplicates and weak input", async () => {
  await newUser(request, app, { email: "dup@example.com" });
  const dup = await request(app).post("/api/auth/register").send({ name: "B", email: "DUP@example.com", password: "secret123" }).expect(409);
  assert.match(dup.body.error, /already exists/);
  await request(app).post("/api/auth/register").send({ name: "A", email: "pending@example.com", password: "secret123" }).expect(201);
  const pending = await request(app).post("/api/auth/register").send({ name: "B", email: "pending@example.com", password: "secret123" }).expect(409);
  assert.match(pending.body.error, /waiting for its verification code/);

  const weak = await request(app).post("/api/auth/register").send({ name: "C", email: "c@example.com", password: "short" }).expect(400);
  assert.ok(weak.body.fields.password);
  const noDigit = await request(app).post("/api/auth/register").send({ name: "C", email: "c@example.com", password: "lettersonly" }).expect(400);
  assert.match(noDigit.body.fields.password, /letter and one number/);
  const badEmail = await request(app).post("/api/auth/register").send({ name: "C", email: "not-an-email", password: "secret123" }).expect(400);
  assert.ok(badEmail.body.fields.email);
  const extra = await request(app).post("/api/auth/register").send({ name: "C", email: "c2@example.com", password: "secret123", isDemo: true }).expect(400);
  assert.ok(extra.body.fields, "unknown fields are rejected");
});

test("login works with the right password and gives one generic error otherwise", async () => {
  const { credentials } = await newUser(request, app);
  const wrongPass = await request(app).post("/api/auth/login").send({ email: credentials.email, password: "wrong-pass1" }).expect(401);
  const noUser = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "whatever1" }).expect(401);
  assert.equal(wrongPass.body.error, noUser.body.error, "same message, so emails can't be discovered");

  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email: credentials.email.toUpperCase(), password: credentials.password }).expect(200);
  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.user.email, credentials.email);
});

test("protected routes need a valid session", async () => {
  await request(app).get("/api/auth/me").expect(401);
  await request(app).get("/api/workouts").expect(401);
  await request(app).get("/api/auth/me").set("Cookie", "hale_session=not.a.jwt").expect(401);

  // A token signed with a different secret is rejected.
  const jwt = (await import("jsonwebtoken")).default;
  const forged = jwt.sign({ sub: "64b7f9f9f9f9f9f9f9f9f9f9" }, "some-other-secret-some-other-secret");
  await request(app).get("/api/auth/me").set("Cookie", `hale_session=${forged}`).expect(401);

  // An expired token is rejected.
  const expired = jwt.sign({ sub: "64b7f9f9f9f9f9f9f9f9f9f9", exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
  const res = await request(app).get("/api/auth/me").set("Cookie", `hale_session=${expired}`).expect(401);
  assert.match(res.body.error, /expired/);
});

test("logout clears the cookie", async () => {
  const { agent } = await newUser(request, app);
  await agent.get("/api/auth/me").expect(200);
  const res = await agent.post("/api/auth/logout").expect(204);
  assert.match(res.headers["set-cookie"].join(";"), /hale_session=;/);
  await agent.get("/api/auth/me").expect(401);
});

test("demo creates a temporary account full of sample data", async () => {
  const agent = request.agent(app);
  agent.set("X-Client-Day", "2026-12-20");
  const res = await agent.post("/api/auth/demo").expect(201);
  assert.equal(res.body.user.isDemo, true);
  assert.equal(res.body.user.onboarded, true);
  const workouts = await agent.get("/api/workouts").expect(200);
  assert.ok(workouts.body.length >= 8, `expected sample workouts, got ${workouts.body.length}`);
  const trends = await agent.get("/api/stats/trends?from=2026-11-21&to=2026-12-20").expect(200);
  assert.equal(trends.body.rows.length, 30);
  assert.ok(trends.body.rows.filter((r) => r.mealEntries > 0).length >= 20);
  const goals = await agent.get("/api/goals").expect(200);
  assert.equal(goals.body.length, 6);
});

test("repeated failed logins are rate limited", async () => {
  const { credentials } = await newUser(request, app);
  for (let i = 0; i < 10; i += 1) {
    await request(app).post("/api/auth/login").send({ email: credentials.email, password: "wrong-pass1" }).expect(401);
  }
  const blocked = await request(app).post("/api/auth/login").send({ email: credentials.email, password: credentials.password }).expect(429);
  assert.match(blocked.body.error, /Too many failed logins/);
  // A different account from the same network is not affected.
  const other = await newUser(request, app);
  await request(app).post("/api/auth/login").send({ email: other.credentials.email, password: other.credentials.password }).expect(200);
});

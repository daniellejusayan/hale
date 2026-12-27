import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

const PROFILE = { sex: "female", birthDate: "2003-05-01", heightCm: 160, weightKg: 55, activityLevel: "moderate", goal: "maintain" };

test("profile update computes targets with Mifflin–St Jeor", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.patch("/api/users/me").send({ profile: PROFILE, onboarded: true }).expect(200);
  // BMR = 10×55 + 6.25×160 − 5×23 − 161 = 1274; × 1.55 = 1974.7 → 1970 kcal
  assert.deepEqual(
    { ...res.body.user.targets },
    { mode: "auto", calories: 1970, protein: 77, carbs: 278, fat: 61, fiber: 28, sodium: 2300, water: 2000, steps: 8000, sleep: 8, activeMinutes: 150 },
  );
  assert.equal(res.body.user.onboarded, true);

  // Changing the goal moves the calories: lose = −500 kcal
  const lose = await agent.patch("/api/users/me").send({ profile: { goal: "lose" } }).expect(200);
  assert.equal(lose.body.user.targets.calories, 1470);
  assert.equal(lose.body.user.profile.heightCm, 160, "partial update keeps the other fields");

  // The weight is also recorded in today's log
  const log = await agent.get(`/api/daily/${TODAY}`).expect(200);
  assert.equal(log.body.weightKg, 55);
});

test("never suggests fewer than 1,200 kcal", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent
    .patch("/api/users/me")
    .send({ profile: { sex: "female", birthDate: "1950-01-01", heightCm: 150, weightKg: 42, activityLevel: "sedentary", goal: "lose" } })
    .expect(200);
  assert.equal(res.body.user.targets.calories, 1200);
});

test("custom targets stay put until reset to auto", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: PROFILE }).expect(200);
  const custom = await agent.put("/api/users/me/targets").send({ mode: "custom", calories: 2200, protein: 120, steps: 10000 }).expect(200);
  assert.equal(custom.body.user.targets.mode, "custom");
  assert.equal(custom.body.user.targets.calories, 2200);
  assert.equal(custom.body.user.targets.fat, 61, "unchanged targets are kept");

  const afterProfile = await agent.patch("/api/users/me").send({ profile: { weightKg: 60 } }).expect(200);
  assert.equal(afterProfile.body.user.targets.calories, 2200, "custom targets ignore profile changes");

  const suggested = await agent.get("/api/users/me/targets").expect(200);
  assert.equal(suggested.body.suggested.computed, true);
  assert.ok(suggested.body.suggested.bmr > 1000);

  const reset = await agent.put("/api/users/me/targets").send({ mode: "auto" }).expect(200);
  assert.equal(reset.body.user.targets.mode, "auto");
  assert.notEqual(reset.body.user.targets.calories, 2200);

  await agent.put("/api/users/me/targets").send({ mode: "custom", calories: 100 }).expect(400);
});

test("preferences and validation", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.patch("/api/users/me").send({ preferences: { units: "imperial", theme: "dark", notifications: { browser: true } } }).expect(200);
  assert.equal(res.body.user.preferences.units, "imperial");
  assert.equal(res.body.user.preferences.notifications.browser, true);
  assert.equal(res.body.user.preferences.notifications.reminders, true, "other notification settings untouched");
  await agent.patch("/api/users/me").send({ preferences: { units: "furlongs" } }).expect(400);
  await agent.patch("/api/users/me").send({ email: "hacker@example.com" }).expect(400);
  await agent.patch("/api/users/me").send({ profile: { heightCm: 20 } }).expect(400);
  const young = await agent.patch("/api/users/me").send({ profile: { birthDate: "2020-01-01" } }).expect(400);
  assert.match(young.body.fields["profile.birthDate"], /18/);
  // The limit is calendar-based: the day before the 18th birthday is too young, the birthday itself is fine.
  const day = (years, days = 0) => {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() - years);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  await agent.patch("/api/users/me").send({ profile: { birthDate: day(18, 1) } }).expect(400);
  await agent.patch("/api/users/me").send({ profile: { birthDate: day(18) } }).expect(200);
});

test("change password", async () => {
  const { agent, credentials } = await newUser(request, app);
  await agent.put("/api/users/me/password").send({ currentPassword: "nope-nope1", newPassword: "newsecret1" }).expect(401);
  await agent.put("/api/users/me/password").send({ currentPassword: credentials.password, newPassword: "weak" }).expect(400);
  await agent.put("/api/users/me/password").send({ currentPassword: credentials.password, newPassword: "newsecret1" }).expect(200);
  await request(app).post("/api/auth/login").send({ email: credentials.email, password: credentials.password }).expect(401);
  await request(app).post("/api/auth/login").send({ email: credentials.email, password: "newsecret1" }).expect(200);
});

test("export and delete account", async () => {
  const { agent, credentials } = await newUser(request, app);
  await agent.post("/api/workouts").send({ day: TODAY, type: "yoga", durationMin: 30 }).expect(201);
  const exp = await agent.get("/api/users/me/export").expect(200);
  assert.match(exp.headers["content-disposition"], /attachment/);
  assert.equal(exp.body.workouts.length, 1);
  assert.equal(exp.body.account.email, credentials.email);
  assert.equal(exp.body.account.passwordHash, undefined);

  await agent.post("/api/users/me/delete").send({ password: "wrong-pass1" }).expect(401);
  await agent.post("/api/users/me/delete").send({ password: credentials.password }).expect(204);
  await agent.get("/api/auth/me").expect(401);
  await request(app).post("/api/auth/login").send({ email: credentials.email, password: credentials.password }).expect(401);
  const mongoose = (await import("mongoose")).default;
  assert.equal(await mongoose.model("Workout").countDocuments({}), 0, "their data is gone too");
});

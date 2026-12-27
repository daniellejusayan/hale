import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("daily log: set values, clear them, one log per day", async () => {
  const { agent } = await newUser(request, app);
  const empty = await agent.get(`/api/daily/${TODAY}`).expect(200);
  assert.equal(empty.body.steps, null);

  const set = await agent.put(`/api/daily/${TODAY}`).send({ steps: 6400, sleepHours: 7.5, sleepQuality: 4 }).expect(200);
  assert.equal(set.body.steps, 6400);
  const again = await agent.put(`/api/daily/${TODAY}`).send({ steps: 7000, sleepHours: null }).expect(200);
  assert.equal(again.body.steps, 7000);
  assert.equal(again.body.sleepHours, undefined, "null clears a value");
  assert.equal(again.body.sleepQuality, 4);

  const list = await agent.get(`/api/daily?from=${TODAY}&to=${TODAY}`).expect(200);
  assert.equal(list.body.length, 1, "still a single log for the day");
  await agent.put(`/api/daily/${TODAY}`).send({ sleepHours: 30 }).expect(400);
  await agent.put(`/api/daily/${TODAY}`).send({ steps: 10.5 }).expect(400);
  await agent.put("/api/daily/2026-13-01").send({ steps: 1 }).expect(400);
});

test("water quick-add increments and never goes below zero", async () => {
  const { agent } = await newUser(request, app);
  await agent.post(`/api/daily/${TODAY}/increment`).send({ field: "waterMl", amount: 250 }).expect(200);
  const two = await agent.post(`/api/daily/${TODAY}/increment`).send({ field: "waterMl", amount: 250 }).expect(200);
  assert.equal(two.body.waterMl, 500);
  const neg = await agent.post(`/api/daily/${TODAY}/increment`).send({ field: "waterMl", amount: -1000 }).expect(200);
  assert.equal(neg.body.waterMl, 0);
  await agent.post(`/api/daily/${TODAY}/increment`).send({ field: "weightKg", amount: 1 }).expect(400);
});

test("logging the newest weight updates the profile and auto targets", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: { sex: "male", birthDate: "1996-01-01", heightCm: 175, weightKg: 80, activityLevel: "light", goal: "maintain" } }).expect(200);
  const before = (await agent.get("/api/auth/me").expect(200)).body.user;

  await agent.put("/api/daily/2026-12-21").send({ weightKg: 78 }).expect(200);
  const after1 = (await agent.get("/api/auth/me").expect(200)).body.user;
  assert.equal(after1.profile.weightKg, 78);
  assert.ok(after1.targets.calories < before.targets.calories, "lighter body → fewer calories");

  // An older entry doesn't overwrite the newer weight
  await agent.put("/api/daily/2026-12-01").send({ weightKg: 82 }).expect(200);
  const after2 = (await agent.get("/api/auth/me").expect(200)).body.user;
  assert.equal(after2.profile.weightKg, 78);
});

test("mood check-ins and mindful sessions", async () => {
  const { agent } = await newUser(request, app);
  const m = await agent
    .post("/api/mind/mood")
    .send({ day: TODAY, mood: 4, stress: 2, energy: 3, tags: ["exercise", "friends"], note: "Good run with friends", gratitude: ["Sunshine"] })
    .expect(201);
  assert.deepEqual(m.body.tags, ["exercise", "friends"]);
  await agent.post("/api/mind/mood").send({ day: TODAY, mood: 2, stress: 5 }).expect(201);
  await agent.post("/api/mind/mood").send({ day: TODAY, mood: 6 }).expect(400);
  await agent.post("/api/mind/mood").send({ day: TODAY, mood: 3, tags: ["dancing"] }).expect(400);
  await agent.post("/api/mind/mood").send({ day: TODAY, mood: 3, gratitude: ["a", "b", "c", "d"] }).expect(400);

  const upd = await agent.patch(`/api/mind/mood/${m.body.id}`).send({ note: "Edited", stress: null }).expect(200);
  assert.equal(upd.body.note, "Edited");
  assert.equal(upd.body.stress, undefined);

  await agent.post("/api/mind/mindful").send({ day: TODAY, technique: "box", durationSec: 240 }).expect(201);
  await agent.post("/api/mind/mindful").send({ day: TODAY, technique: "spin", durationSec: 240 }).expect(400);

  const summary = await agent.get(`/api/stats/summary?day=${TODAY}`).expect(200);
  assert.equal(summary.body.today.checkIns, 2);
  assert.equal(summary.body.today.mood, 3); // (4 + 2) / 2
  assert.equal(summary.body.today.stress, 5, "stress average ignores the cleared value");
  assert.equal(summary.body.today.mindfulMinutes, 4);

  const list = await agent.get(`/api/mind/mood?from=${TODAY}&to=${TODAY}`).expect(200);
  assert.equal(list.body.length, 2);
  await agent.delete(`/api/mind/mood/${m.body.id}`).expect(204);
});

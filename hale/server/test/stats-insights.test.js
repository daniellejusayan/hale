import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("summary adds up today and this week", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: { weightKg: 70 } }).expect(200);
  await agent.post("/api/workouts").send({ day: "2026-12-15", type: "running", durationMin: 30, distanceKm: 5 }).expect(201);
  await agent.post("/api/workouts").send({ day: TODAY, type: "cycling", durationMin: 60, distanceKm: 20, intensity: "vigorous" }).expect(201);
  await agent.post("/api/workouts").send({ day: "2026-12-13", type: "yoga", durationMin: 30 }).expect(201); // last week
  await agent.put(`/api/daily/${TODAY}`).send({ steps: 9000, waterMl: 1500, sleepHours: 7 }).expect(200);

  const s = (await agent.get(`/api/stats/summary?day=${TODAY}`).expect(200)).body;
  assert.equal(s.today.workouts, 1);
  assert.equal(s.today.caloriesBurned, 700); // 10.0 × 70 × 1 h
  assert.equal(s.today.vigorousMinutes, 60);
  assert.equal(s.week.from, "2026-12-14");
  assert.equal(s.week.workouts, 2);
  assert.equal(s.week.activeMinutes, 90);
  assert.equal(s.week.distanceKm, 25);
  assert.equal(s.last7.length, 7);
  assert.equal(s.targets.steps, 8000);
  assert.equal(s.weight.latest, 70);
});

test("week can start on Sunday", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ preferences: { weekStartsOn: 0 } }).expect(200);
  const s = (await agent.get(`/api/stats/summary?day=${TODAY}`).expect(200)).body;
  assert.equal(s.week.from, TODAY, "2026-12-20 is a Sunday");
});

test("trends return one row per day with gaps as null", async () => {
  const { agent } = await newUser(request, app);
  await agent.post("/api/meals").send({ day: "2026-12-18", mealType: "lunch", name: "Rice", nutrients: { calories: 600, protein: 20 } }).expect(201);
  await agent.post("/api/meals").send({ day: TODAY, mealType: "lunch", name: "Rice", nutrients: { calories: 800, protein: 30 } }).expect(201);
  const t = (await agent.get(`/api/stats/trends?from=2026-12-14&to=${TODAY}`).expect(200)).body;
  assert.equal(t.rows.length, 7);
  assert.equal(t.rows.find((r) => r.day === "2026-12-16").calories, null);
  assert.equal(t.averages.calories, 700, "average over days with food logged");
  await agent.get("/api/stats/trends?from=2024-01-01&to=2026-12-20").expect(400);
});

test("workout breakdown groups by activity type", async () => {
  const { agent } = await newUser(request, app);
  for (const w of [{ type: "running", durationMin: 30, distanceKm: 5 }, { type: "running", durationMin: 40, distanceKm: 7 }, { type: "yoga", durationMin: 20 }]) {
    await agent.post("/api/workouts").send({ day: TODAY, ...w }).expect(201);
  }
  const b = (await agent.get(`/api/stats/workouts?from=2026-12-01&to=${TODAY}`).expect(200)).body;
  assert.deepEqual(b.types.map((t) => [t.type, t.sessions, t.minutes, t.distanceKm]), [["running", 2, 70, 12], ["yoga", 1, 20, 0]]);
});

test("insights for a brand-new user suggest first steps", async () => {
  const { agent } = await newUser(request, app);
  const res = (await agent.get("/api/insights").expect(200)).body;
  assert.deepEqual(res.insights.map((i) => i.id), ["start-workout", "start-meals", "start-checkin"]);
  assert.equal(res.coach.enabled, false);
});

test("insights react to the data", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: { sex: "male", birthDate: "1995-06-01", heightCm: 178, weightKg: 75, activityLevel: "moderate", goal: "maintain" } }).expect(200);
  const days = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"];
  for (const day of days) {
    // Salty, low-protein food; short sleep; little water; high stress; running only.
    await agent.post("/api/meals").send({ day, mealType: "lunch", name: "Instant noodles", nutrients: { calories: 1500, protein: 30, fiber: 5, sodium: 3200 } }).expect(201);
    await agent.put(`/api/daily/${day}`).send({ sleepHours: 5.5, waterMl: 600, steps: 3000 }).expect(200);
    await agent.post("/api/mind/mood").send({ day, mood: 2, stress: 5 }).expect(201);
  }
  for (const day of ["2026-12-08", "2026-12-10", "2026-12-15", "2026-12-17"]) {
    await agent.post("/api/workouts").send({ day, type: "running", durationMin: 25 }).expect(201);
  }
  const ids = (await agent.get("/api/insights").expect(200)).body.insights.map((i) => i.id);
  for (const expected of ["sodium", "protein", "stress", "sleep-low", "water", "strength"]) {
    assert.ok(ids.includes(expected), `expected "${expected}" in ${ids.join(", ")}`);
  }
  // Six low moods in a row: the low-mood caution comes first, then the other cautions.
  assert.deepEqual(ids.slice(0, 2), ["low-mood", "sodium"], "cautions come first, mental health first of all");
  assert.ok(ids.length <= 8);
});

test("AI coach is off without an API key", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.post("/api/insights/coach").send({ message: "How am I doing?" }).expect(503);
  assert.match(res.body.error, /turned off/);
  await agent.post("/api/insights/coach").send({ message: "" }).expect(400);
});

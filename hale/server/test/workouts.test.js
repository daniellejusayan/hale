import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

async function userWithWeight(kg = 60) {
  const u = await newUser(request, app);
  await u.agent.patch("/api/users/me").send({ profile: { weightKg: kg } }).expect(200);
  return u;
}

test("calories are estimated from MET × weight × hours", async () => {
  const { agent } = await userWithWeight(60);
  // Running, moderate (MET 9.8): 9.8 × 60 × 0.5 h = 294 kcal
  const run = await agent.post("/api/workouts").send({ day: TODAY, type: "running", durationMin: 30, distanceKm: 5 }).expect(201);
  assert.equal(run.body.calories, 294);
  assert.equal(run.body.caloriesEstimated, true);
  assert.equal(run.body.intensity, "moderate");

  // Changing the duration re-estimates: 45 min → 441 kcal
  const longer = await agent.patch(`/api/workouts/${run.body.id}`).send({ durationMin: 45 }).expect(200);
  assert.equal(longer.body.calories, 441);

  // Typing calories keeps the user's number, even if the duration changes later
  const typed = await agent.patch(`/api/workouts/${run.body.id}`).send({ calories: 500 }).expect(200);
  assert.equal(typed.body.caloriesEstimated, false);
  const again = await agent.patch(`/api/workouts/${run.body.id}`).send({ durationMin: 20 }).expect(200);
  assert.equal(again.body.calories, 500);

  // Sending null asks for a new estimate: 20 min → 196 kcal
  const reset = await agent.patch(`/api/workouts/${run.body.id}`).send({ calories: null }).expect(200);
  assert.equal(reset.body.calories, 196);
  assert.equal(reset.body.caloriesEstimated, true);

  const est = await agent.get("/api/workouts/estimate?type=cycling&intensity=vigorous&durationMin=60").expect(200);
  assert.equal(est.body.calories, 600); // 10.0 × 60 × 1 h
});

test("strength workouts keep their exercises; optional fields can be cleared", async () => {
  const { agent } = await userWithWeight(70);
  const res = await agent
    .post("/api/workouts")
    .send({ day: TODAY, type: "strength", durationMin: 40, intensity: "vigorous", exercises: [{ name: "Squat", sets: 3, reps: 8, weightKg: 60 }], notes: "Leg day" })
    .expect(201);
  assert.equal(res.body.exercises[0].name, "Squat");
  assert.equal(res.body.calories, 280); // 6.0 × 70 × 40/60
  const cleared = await agent.patch(`/api/workouts/${res.body.id}`).send({ notes: "", distanceKm: null }).expect(200);
  assert.equal(cleared.body.notes, "");
});

test("list filters by date range and type", async () => {
  const { agent } = await userWithWeight();
  for (const [day, type] of [["2026-12-01", "running"], ["2026-12-10", "yoga"], ["2026-12-15", "running"], ["2026-12-20", "cycling"]]) {
    await agent.post("/api/workouts").send({ day, type, durationMin: 30 }).expect(201);
  }
  const range = await agent.get("/api/workouts?from=2026-12-05&to=2026-12-16").expect(200);
  assert.deepEqual(range.body.map((w) => w.day), ["2026-12-15", "2026-12-10"], "newest first");
  const runs = await agent.get("/api/workouts?type=running").expect(200);
  assert.equal(runs.body.length, 2);
  await agent.get("/api/workouts?from=2026-12-20&to=2026-12-01").expect(400);
  await agent.get("/api/workouts?from=2026-02-30").expect(400);
});

test("validation rejects bad input", async () => {
  const { agent } = await userWithWeight();
  const r1 = await agent.post("/api/workouts").send({ day: TODAY, type: "flying", durationMin: 30 }).expect(400);
  assert.ok(r1.body.fields.type);
  await agent.post("/api/workouts").send({ day: TODAY, type: "running", durationMin: 0 }).expect(400);
  await agent.post("/api/workouts").send({ day: TODAY, type: "running", durationMin: "30" }).expect(400);
  await agent.post("/api/workouts").send({ day: "20-12-2026", type: "running", durationMin: 30 }).expect(400);
  await agent.post("/api/workouts").send({ type: "running", durationMin: 30 }).expect(400);
  await agent.get("/api/workouts/not-an-id").expect(400);
});

test("users can never touch each other's workouts", async () => {
  const alice = await userWithWeight();
  const bob = await userWithWeight();
  const w = await alice.agent.post("/api/workouts").send({ day: TODAY, type: "running", durationMin: 30 }).expect(201);

  await bob.agent.get(`/api/workouts/${w.body.id}`).expect(404);
  await bob.agent.patch(`/api/workouts/${w.body.id}`).send({ durationMin: 1 }).expect(404);
  await bob.agent.delete(`/api/workouts/${w.body.id}`).expect(404);
  assert.equal((await bob.agent.get("/api/workouts").expect(200)).body.length, 0);

  // Trying to assign the workout to someone else is rejected by the schema.
  await bob.agent.post("/api/workouts").send({ day: TODAY, type: "running", durationMin: 30, user: alice.user.id }).expect(400);

  const still = await alice.agent.get(`/api/workouts/${w.body.id}`).expect(200);
  assert.equal(still.body.durationMin, 30);
  assert.equal(still.body.user, undefined, "owner id is not exposed");
  await alice.agent.delete(`/api/workouts/${w.body.id}`).expect(204);
  await alice.agent.get(`/api/workouts/${w.body.id}`).expect(404);
});

// Safety rules for targets: BMI checks, health considerations, protein for larger bodies
// and minimum calories by sex.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser } from "./helpers.js";
import { bmiOf, healthyWeightRange, proteinWeightKg, minCaloriesFor } from "../src/services/health.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

const BASE = { sex: "female", birthDate: "1996-04-12", heightCm: 165, activityLevel: "light" };
const insightIds = async (agent) => (await agent.get("/api/insights").expect(200)).body.insights.map((i) => i.id);

test("BMI, healthy range, protein weight and calorie floors", () => {
  assert.equal(bmiOf({ weightKg: 48, heightCm: 165 }), 17.6);
  assert.equal(bmiOf({ weightKg: 48 }), null);
  // 165 cm: 18.5 × 1.65² = 50.37 → 50.4 kg; 24.9 × 1.65² = 67.79 → 67.7 kg
  assert.deepEqual(healthyWeightRange(165), { min: 50.4, max: 67.7 });
  // 175 cm, 120 kg: protein is based on the top of the healthy range (76.2 kg), not 120 kg
  assert.equal(proteinWeightKg({ weightKg: 120, heightCm: 175 }), 76.2);
  assert.equal(proteinWeightKg({ weightKg: 60, heightCm: 175 }), 60);
  assert.deepEqual([minCaloriesFor("female"), minCaloriesFor("male"), minCaloriesFor("other"), minCaloriesFor(undefined)], [1200, 1500, 1350, 1350]);
});

test("an underweight user can't choose to lose weight", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 48, goal: "lose" } }).expect(400);
  assert.match(res.body.fields["profile.goal"], /BMI is 17\.6/);

  const ok = await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 48, goal: "maintain" } }).expect(200);
  assert.equal(ok.body.user.profile.goal, "maintain");
  assert.ok((await insightIds(agent)).includes("underweight"), "a caution card explains why");
});

test("dropping into the underweight range removes the calorie cut", async () => {
  const { agent } = await newUser(request, app);
  const maintain = await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 49, goal: "maintain" } }).expect(200);
  await agent.patch("/api/users/me").send({ profile: { weightKg: 60, goal: "lose" } }).expect(200);
  // Only the weight changes, so the request is accepted, but no deficit is applied.
  const lighter = await agent.patch("/api/users/me").send({ profile: { weightKg: 49 } }).expect(200);
  assert.equal(lighter.body.user.targets.calories, maintain.body.user.targets.calories);
  const { suggested } = (await agent.get("/api/users/me/targets").expect(200)).body;
  assert.equal(suggested.info.noCutReason, "underweight");
  assert.equal(suggested.info.adjustment, 0);
  assert.equal(suggested.info.bmi, 18);
});

test("target weight can't be underweight for the user's height", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 70, goal: "lose", targetWeightKg: 45 } }).expect(400);
  assert.match(res.body.fields["profile.targetWeightKg"], /at least 50\.4 kg/);
  await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 70, goal: "lose", targetWeightKg: 60 } }).expect(200);
  // Lowering the height later re-checks the saved target: 60 kg at 190 cm is BMI 16.6.
  await agent.patch("/api/users/me").send({ profile: { heightCm: 190 } }).expect(400);
});

test("pregnancy, breastfeeding or a condition: no calorie cut, moderate protein", async () => {
  const { agent } = await newUser(request, app);
  const maintain = await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 70, goal: "maintain" } }).expect(200);
  const lose = await agent.patch("/api/users/me").send({ profile: { goal: "lose" } }).expect(200);
  assert.equal(lose.body.user.targets.calories, maintain.body.user.targets.calories - 500);
  assert.equal(lose.body.user.targets.protein, 122, "67.7 kg (top of healthy range) × 1.8");

  const careful = await agent.patch("/api/users/me").send({ profile: { considerations: ["pregnant"] } }).expect(200);
  assert.deepEqual(careful.body.user.profile.considerations, ["pregnant"]);
  assert.equal(careful.body.user.targets.calories, maintain.body.user.targets.calories, "no deficit");
  assert.equal(careful.body.user.targets.protein, 68, "1.0 g per kg of 67.7 kg");
  assert.equal((await agent.get("/api/users/me/targets").expect(200)).body.suggested.info.noCutReason, "consideration");
  assert.ok((await insightIds(agent)).includes("health-consideration"));

  const cleared = await agent.patch("/api/users/me").send({ profile: { considerations: [] } }).expect(200);
  assert.equal(cleared.body.user.targets.calories, maintain.body.user.targets.calories - 500, "cut returns when cleared");
  await agent.patch("/api/users/me").send({ profile: { considerations: ["smoker"] } }).expect(400);
});

test("protein for a larger body uses a healthy weight", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.patch("/api/users/me").send({ profile: { sex: "male", birthDate: "1990-01-01", heightCm: 175, weightKg: 120, goal: "lose" } }).expect(200);
  assert.equal(res.body.user.targets.protein, 137, "76.2 kg × 1.8, not 120 kg × 1.8 = 216 g");
});

test("men are never offered fewer than 1,500 kcal", async () => {
  const { agent } = await newUser(request, app);
  // BMR = 500 + 1000 − 5×age + 5; with the 1.2 factor and −500 this lands well under 1,500.
  const res = await agent.patch("/api/users/me").send({ profile: { sex: "male", birthDate: "1950-01-01", heightCm: 160, weightKg: 50, activityLevel: "sedentary", goal: "lose" } }).expect(200);
  assert.equal(res.body.user.targets.calories, 1500);
});

test("a very low custom calorie target is allowed but flagged", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: { ...BASE, weightKg: 60 } }).expect(200);
  await agent.put("/api/users/me/targets").send({ mode: "custom", calories: 1000 }).expect(200);
  assert.ok((await insightIds(agent)).includes("calories-target-low"));
  await agent.put("/api/users/me/targets").send({ mode: "custom", calories: 1800 }).expect(200);
  assert.ok(!(await insightIds(agent)).includes("calories-target-low"));
});

test("meta shares the health limits with the app", async () => {
  const meta = (await request(app).get("/api/meta").expect(200)).body;
  assert.deepEqual(meta.health.healthyBmi, { min: 18.5, max: 24.9 });
  assert.equal(meta.health.minCalories.male, 1500);
  assert.deepEqual(meta.health.considerations, ["pregnant", "breastfeeding", "condition"]);
});

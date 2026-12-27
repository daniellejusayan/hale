import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("food search finds built-in foods by name, alias and category", async () => {
  const { agent } = await newUser(request, app);
  const kaprao = await agent.get("/api/foods?q=kaprao").expect(200);
  assert.equal(kaprao.body.results[0].id, "b:pad-kra-pao");
  assert.equal(kaprao.body.results[0].source, "builtin");

  const banana = await agent.get("/api/foods?q=ban").expect(200);
  assert.equal(banana.body.results[0].name, "Banana", "prefix matches come first");

  const thai = await agent.get(`/api/foods?category=${encodeURIComponent("Thai dishes")}`).expect(200);
  assert.ok(thai.body.results.length >= 8);
  assert.ok(thai.body.results.every((f) => f.category === "Thai dishes"));
  assert.ok(thai.body.categories.includes("Fruit"));

  await agent.get("/api/foods?category=Candy").expect(400);
  const regex = await agent.get(`/api/foods?q=${encodeURIComponent("(.*")}`).expect(200);
  assert.ok(Array.isArray(regex.body.results), "special characters are escaped, not run as a regex");
});

test("custom foods: create, search first, edit, delete", async () => {
  const { agent } = await newUser(request, app);
  const created = await agent
    .post("/api/foods/custom")
    .send({ name: "Mom's chicken soup", serving: { amount: 1, unit: "bowl", label: "1 bowl" }, nutrients: { calories: 220, protein: 18, carbs: 15, fat: 9, sodium: 800 } })
    .expect(201);
  assert.equal(created.body.nutrients.fiber, 0, "missing nutrients default to 0");

  const found = await agent.get("/api/foods?q=chicken").expect(200);
  assert.equal(found.body.results[0].name, "Mom's chicken soup");
  assert.equal(found.body.results[0].source, "custom");

  const mine = await agent.get("/api/foods?category=My%20foods").expect(200);
  assert.equal(mine.body.results.length, 1);

  const edited = await agent.patch(`/api/foods/custom/${created.body.id}`).send({ favorite: true, nutrients: { calories: 250, protein: 20 } }).expect(200);
  assert.equal(edited.body.nutrients.calories, 250);
  assert.equal(edited.body.favorite, true);

  const other = await newUser(request, app);
  const theirs = await other.agent.get("/api/foods?q=chicken").expect(200);
  assert.ok(theirs.body.results.every((f) => f.source === "builtin"), "custom foods are private");
  await other.agent.delete(`/api/foods/custom/${created.body.id}`).expect(404);

  await agent.delete(`/api/foods/custom/${created.body.id}`).expect(204);
  await agent.post("/api/foods/custom").send({ name: "No calories", serving: { amount: 1, unit: "g" }, nutrients: { protein: 3 } }).expect(400);
});

test("meal entries: log, list by day, edit, copy, delete", async () => {
  const { agent } = await newUser(request, app);
  const banana = { day: TODAY, mealType: "breakfast", name: "Banana", source: "builtin", foodId: "b:banana", servings: 2, servingLabel: "1 medium (118 g)", nutrients: { calories: 210, protein: 2.6, carbs: 54, fat: 0.8, fiber: 6.2, sugar: 28.8, potassium: 844 } };
  const b = await agent.post("/api/meals").send(banana).expect(201);
  await agent.post("/api/meals").send({ day: TODAY, mealType: "lunch", name: "Street noodles", source: "manual", nutrients: { calories: 480, protein: 20, sodium: 1500 } }).expect(201);
  await agent.post("/api/meals").send({ day: "2026-12-19", mealType: "dinner", name: "Salad", nutrients: { calories: 150 } }).expect(201);

  const today = await agent.get(`/api/meals?day=${TODAY}`).expect(200);
  assert.deepEqual(today.body.map((m) => m.name), ["Banana", "Street noodles"]);

  const edited = await agent.patch(`/api/meals/${b.body.id}`).send({ servings: 1, nutrients: { calories: 105, protein: 1.3, carbs: 27 } }).expect(200);
  assert.equal(edited.body.nutrients.calories, 105);

  const copied = await agent.post("/api/meals/copy").send({ fromDay: TODAY, toDay: "2026-12-21", mealType: "breakfast" }).expect(201);
  assert.equal(copied.body.length, 1);
  assert.equal(copied.body[0].day, "2026-12-21");
  assert.notEqual(copied.body[0].id, b.body.id);

  const summary = await agent.get(`/api/stats/summary?day=${TODAY}`).expect(200);
  assert.equal(summary.body.today.calories, 585);
  assert.equal(summary.body.today.sodium, 1500);
  assert.equal(summary.body.today.mealEntries, 2);

  await agent.delete(`/api/meals/${b.body.id}`).expect(204);
  await agent.post("/api/meals").send({ day: TODAY, mealType: "brunch", name: "X", nutrients: { calories: 1 } }).expect(400);
  await agent.post("/api/meals").send({ day: TODAY, mealType: "lunch", name: "X", nutrients: { calories: -5 } }).expect(400);
});

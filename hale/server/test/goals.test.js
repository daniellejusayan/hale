import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

// 2026-12-20 is a Sunday, so with Monday-start weeks the current week is 12-14 … 12-20.

test("starter goals are created once from the user's targets", async () => {
  const { agent } = await newUser(request, app);
  await agent.patch("/api/users/me").send({ profile: { weightKg: 70, targetWeightKg: 65 } }).expect(200);
  const res = await agent.post("/api/goals/starter").expect(201);
  assert.deepEqual(res.body.map((g) => g.metric), ["steps", "workouts", "activeMinutes", "water", "checkIns", "weight"]);
  const again = await agent.post("/api/goals/starter").expect(200);
  assert.equal(again.body.length, 6, "no duplicates");
});

test("daily goals track today's value and a streak", async () => {
  const { agent } = await newUser(request, app);
  const goal = await agent.post("/api/goals").send({ metric: "steps", target: 8000 }).expect(201);
  assert.equal(goal.body.period, "daily", "default period");
  assert.equal(goal.body.current, 0);

  for (const [day, steps] of [["2026-12-17", 9000], ["2026-12-18", 8500], ["2026-12-19", 8100], [TODAY, 4000]]) {
    await agent.put(`/api/daily/${day}`).send({ steps }).expect(200);
  }
  const [steps] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(steps.current, 4000);
  assert.equal(steps.percent, 50);
  assert.equal(steps.met, false);
  assert.equal(steps.streak, 3, "today isn't over yet, so the 3-day streak continues");
  assert.equal(steps.history.length, 7);
});

test("weekly workout goal: progress, achievement notification sent once", async () => {
  const { agent } = await newUser(request, app);
  await agent.post("/api/goals").send({ metric: "workouts", target: 2, title: "Twice a week" }).expect(201);
  await agent.post("/api/workouts").send({ day: "2026-12-12", type: "running", durationMin: 30 }).expect(201); // last week
  await agent.post("/api/workouts").send({ day: "2026-12-15", type: "running", durationMin: 30 }).expect(201);
  let [g] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(g.current, 1);
  assert.equal(g.periodStart, "2026-12-14");

  await agent.post("/api/workouts").send({ day: "2026-12-18", type: "yoga", durationMin: 30 }).expect(201);
  [g] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(g.met, true);

  await agent.post("/api/workouts").send({ day: TODAY, type: "walking", durationMin: 30 }).expect(201);
  const { body } = await agent.get("/api/notifications").expect(200);
  const wins = body.items.filter((n) => n.type === "achievement");
  assert.equal(wins.length, 1, "announced exactly once per week");
  assert.match(wins[0].title, /Twice a week/);
  assert.equal(body.unread, 1);
});

test("calorie goals are 'at most' and only count days with food logged", async () => {
  const { agent } = await newUser(request, app);
  const g = await agent.post("/api/goals").send({ metric: "caloriesIn", target: 1800 }).expect(201);
  assert.equal(g.body.direction, "atMost");
  assert.equal(g.body.met, false, "no food logged → not met");
  await agent.post("/api/meals").send({ day: TODAY, mealType: "lunch", name: "Lunch", nutrients: { calories: 900 } }).expect(201);
  let [goal] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(goal.status, "on_track");
  await agent.post("/api/meals").send({ day: TODAY, mealType: "dinner", name: "Big dinner", nutrients: { calories: 1200 } }).expect(201);
  [goal] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(goal.status, "over");
  const notes = (await agent.get("/api/notifications").expect(200)).body.items;
  assert.equal(notes.length, 0, "'at most' goals don't send achievement notifications");
});

test("weight goal measures the distance covered", async () => {
  const { agent } = await newUser(request, app);
  await agent.post("/api/goals").send({ metric: "weight", target: 70 }).expect(400); // no weight yet
  await agent.put("/api/daily/2026-12-01").send({ weightKg: 80 }).expect(200);
  const g = await agent.post("/api/goals").send({ metric: "weight", target: 70 }).expect(201);
  assert.equal(g.body.direction, "down");
  assert.equal(g.body.period, "once");
  await agent.put(`/api/daily/${TODAY}`).send({ weightKg: 77.5 }).expect(200);
  const [w] = (await agent.get("/api/goals").expect(200)).body;
  assert.equal(w.percent, 25); // 2.5 of 10 kg
  assert.equal(w.current, 77.5);
});

test("goal validation, update and delete", async () => {
  const { agent } = await newUser(request, app);
  await agent.post("/api/goals").send({ metric: "workouts", period: "daily", target: 1 }).expect(400);
  await agent.post("/api/goals").send({ metric: "flying", target: 1 }).expect(400);
  await agent.post("/api/goals").send({ metric: "water", target: -5 }).expect(400);
  const g = await agent.post("/api/goals").send({ metric: "water", target: 2000 }).expect(201);
  const upd = await agent.patch(`/api/goals/${g.body.id}`).send({ target: 2500, active: false }).expect(200);
  assert.equal(upd.body.target, 2500);
  assert.equal(upd.body.active, false);
  await agent.patch(`/api/goals/${g.body.id}`).send({ metric: "steps" }).expect(400);
  const other = await newUser(request, app);
  await other.agent.patch(`/api/goals/${g.body.id}`).send({ target: 1 }).expect(404);
  await agent.delete(`/api/goals/${g.body.id}`).expect(204);
});

test("reminders and notifications", async () => {
  const { agent } = await newUser(request, app);
  const r = await agent.post("/api/reminders").send({ title: "Drink water", type: "water", time: "10:30", days: [5, 1, 1, 3] }).expect(201);
  assert.deepEqual(r.body.days, [1, 3, 5], "days are de-duplicated and sorted");
  await agent.post("/api/reminders").send({ title: "Bad", time: "25:00" }).expect(400);
  await agent.post("/api/reminders").send({ title: "Bad", time: "08:00", days: [] }).expect(400);
  const off = await agent.patch(`/api/reminders/${r.body.id}`).send({ enabled: false }).expect(200);
  assert.equal(off.body.enabled, false);
  assert.equal((await agent.get("/api/reminders").expect(200)).body.length, 1);

  const n = await agent.post("/api/notifications").send({ type: "reminder", title: "Drink water", link: "/dashboard" }).expect(201);
  await agent.post("/api/notifications").send({ type: "achievement", title: "Fake win" }).expect(400);
  await agent.post("/api/notifications").send({ type: "reminder", title: "x", link: "https://evil.example" }).expect(400);
  let list = (await agent.get("/api/notifications").expect(200)).body;
  assert.equal(list.unread, 1);
  await agent.patch(`/api/notifications/${n.body.id}/read`).expect(200);
  list = (await agent.get("/api/notifications").expect(200)).body;
  assert.equal(list.unread, 0);
  await agent.post("/api/notifications").send({ type: "reminder", title: "Another" }).expect(201);
  await agent.post("/api/notifications/read-all").expect(200);
  const cleared = await agent.delete("/api/notifications/read").expect(200);
  assert.equal(cleared.body.deleted, 2);
});

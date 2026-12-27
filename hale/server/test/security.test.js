import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser } from "./helpers.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("security headers are set and the framework is hidden", async () => {
  const res = await request(app).get("/api/health").expect(200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.db, "connected");
  assert.equal(res.headers["x-powered-by"], undefined);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.ok(res.headers["content-security-policy"]);
  assert.ok(res.headers["ratelimit-policy"] || res.headers["ratelimit"], "rate limit headers present");
});

test("CORS only allows the configured front end", async () => {
  const ok = await request(app).options("/api/auth/login").set("Origin", "http://localhost:5173").set("Access-Control-Request-Method", "POST").expect(204);
  assert.equal(ok.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(ok.headers["access-control-allow-credentials"], "true");
  const bad = await request(app).options("/api/auth/login").set("Origin", "https://evil.example").set("Access-Control-Request-Method", "POST");
  assert.equal(bad.headers["access-control-allow-origin"], undefined);
});

test("bad JSON, huge bodies and unknown routes get clean JSON errors", async () => {
  const bad = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send('{"email":').expect(400);
  assert.match(bad.body.error, /not valid JSON/);
  const big = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send(JSON.stringify({ email: "a".repeat(200 * 1024) })).expect(413);
  assert.match(big.body.error, /too large/);
  const missing = await request(app).get("/api/nope").expect(404);
  assert.match(missing.body.error, /Route not found/);
});

test("query operators can't be injected", async () => {
  const { agent } = await newUser(request, app);
  await agent.post("/api/workouts").send({ day: "2026-12-20", type: "running", durationMin: 30 }).expect(201);
  await agent.post("/api/workouts").send({ day: "2026-12-20", type: "yoga", durationMin: 30 }).expect(201);
  // Express 5 keeps "type[$ne]" as a plain text key (no nested object), and zod drops
  // unknown keys, so the operator never reaches MongoDB: both workouts come back.
  const res = await agent.get("/api/workouts?type[$ne]=running").expect(200);
  assert.equal(res.body.length, 2);
  await agent.get("/api/workouts?type=running&type=yoga").expect(400); // arrays aren't accepted either
  await request(app).post("/api/auth/login").send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
});

test("form posts from other sites can't use the session (JSON only)", async () => {
  const { agent } = await newUser(request, app);
  const res = await agent.post("/api/workouts").type("form").send("day=2026-12-20&type=running&durationMin=30").expect(400);
  assert.ok(res.body.fields);
});

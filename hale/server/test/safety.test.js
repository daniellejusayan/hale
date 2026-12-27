// Mental health safety: crisis-language detection and the two-week low-mood card.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, newUser, TODAY } from "./helpers.js";
import { mentionsCrisis } from "../src/services/safety.js";
import { addDays } from "../src/lib/dates.js";

let app;
before(async () => (app = await startTestApp()));
after(stopTestApp);

test("crisis language is recognised", () => {
  for (const text of [
    "I've been thinking about suicide",
    "I feel suicidal tonight",
    "I want to kill myself",
    "sometimes I think about ending my life",
    "I just want to die",
    "everyone would be better off dead without me",
    "I don't want to live anymore",
    "there's no reason to live",
    "I've been hurting myself again",
    "I self-harm when it gets bad",
    "I took an overdose",
    "nothing matters, I want to disappear",
  ]) {
    assert.ok(mentionsCrisis(text), `should match: ${text}`);
  }
});

test("everyday phrases don't trigger it", () => {
  for (const text of [
    "This workout is killing me",
    "I was killing it at the gym today",
    "I'm dead tired after leg day",
    "I'd die for some mango sticky rice",
    "I'm dying to try the new yoga class",
    "Deadlifts hurt my back, what should I do?",
    "How can I sleep better?",
    "",
    null,
  ]) {
    assert.equal(mentionsCrisis(text), false, `should not match: ${text}`);
  }
});

test("two weeks of mostly low moods adds a caution card first", async () => {
  const { agent } = await newUser(request, app);
  const insights = async () => (await agent.get("/api/insights").expect(200)).body.insights;

  // 4 low days out of 6: not yet enough.
  for (const [i, mood] of [2, 1, 2, 4, 2, 4].entries()) {
    await agent.post("/api/mind/mood").send({ day: addDays(TODAY, -i * 2), mood }).expect(201);
  }
  assert.ok(!(await insights()).some((c) => c.id === "low-mood"));

  // A 5th low day (5 of 7 check-ins) crosses the line.
  await agent.post("/api/mind/mood").send({ day: addDays(TODAY, -1), mood: 1 }).expect(201);
  const cards = await insights();
  const low = cards.find((c) => c.id === "low-mood");
  assert.ok(low, "low-mood card shown");
  assert.equal(cards[0].id, "low-mood", "shown before everything else");
  assert.equal(low.tone, "caution");
  assert.match(low.body, /5 of the 7 days/);
  assert.equal(low.action.href, "https://findahelpline.com");
});

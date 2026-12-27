// Tests the AI meal estimate against a fake OpenAI-compatible server.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import request from "supertest";

let lastRequest;
let reply = "";

const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    lastRequest = { url: req.url, body: JSON.parse(body || "{}") };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: reply } }] }));
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
process.env.AI_API_KEY = "test-key";
process.env.AI_BASE_URL = `http://127.0.0.1:${fake.address().port}/v1`;
process.env.AI_MODEL = "fake-model";

const { startTestApp, stopTestApp, newUser, TODAY } = await import("./helpers.js");
const { cleanEstimate, extractJson } = await import("../src/services/mealEstimate.js");

let app;
before(async () => (app = await startTestApp()));
after(async () => {
  await stopTestApp();
  fake.close();
});

const GOOD = {
  items: [
    { name: "Chapati (whole-wheat flatbread)", portion: "2 pieces (~80 g)", calories: 240.4, protein: 8.04, carbs: 44, fat: 4, fiber: 7, sodium: 380 },
    { name: "Dal tadka (spiced lentil curry)", portion: "1 bowl (~200 g)", calories: 230, protein: 11, carbs: 28, fat: 8, iron: 2.6, vitaminC: 4 },
    { name: "Mystery item", portion: "1", protein: 5 },
    { name: "Glitch", calories: 999999, sodium: -40 },
  ],
  note: "Assumed ghee in the tadka.",
};

test("estimates a meal, cleans the numbers and sends only the description", async () => {
  const { agent, credentials } = await newUser(request, app, { name: "Private Person" });
  const meta = (await request(app).get("/api/meta").expect(200)).body;
  assert.equal(meta.features.mealEstimate, true);

  reply = "Here you go:\n```json\n" + JSON.stringify(GOOD) + "\n```";
  const res = await agent.post("/api/meals/estimate").send({ description: "2 chapati and a bowl of dal" }).expect(200);

  assert.equal(res.body.items.length, 3, "the item without calories is dropped");
  const [chapati, dal, glitch] = res.body.items;
  assert.deepEqual(chapati, { name: "Chapati (whole-wheat flatbread)", servingLabel: "2 pieces (~80 g)", nutrients: { calories: 240, protein: 8, carbs: 44, fat: 4, fiber: 7, sodium: 380 } });
  assert.equal(dal.nutrients.iron, 2.6);
  assert.equal(glitch.nutrients.calories, 5000, "absurd values are capped");
  assert.equal(glitch.nutrients.sodium, undefined, "negative values are dropped");
  assert.equal(glitch.servingLabel, "1 serving");
  assert.equal(res.body.note, "Assumed ghee in the tadka.");

  assert.equal(lastRequest.url, "/v1/chat/completions");
  assert.equal(lastRequest.body.temperature, 0.2);
  const msgs = lastRequest.body.messages;
  assert.deepEqual(msgs.map((m) => m.role), ["system", "user"]);
  assert.equal(msgs[1].content, "2 chapati and a bowl of dal");
  const sent = JSON.stringify(lastRequest.body);
  assert.ok(!sent.includes(credentials.email) && !sent.includes("Private Person"), "no name or email is sent");

  // Nothing is saved until the user logs it; logged items keep the "estimate" source.
  assert.equal((await agent.get(`/api/meals?day=${TODAY}`).expect(200)).body.length, 0);
  const logged = await agent.post("/api/meals").send({ day: TODAY, mealType: "dinner", name: dal.name, source: "estimate", servings: 1, servingLabel: dal.servingLabel, nutrients: dal.nutrients }).expect(201);
  assert.equal(logged.body.source, "estimate");
});

test("non-food, unreadable replies and bad input get clear errors", async () => {
  const { agent } = await newUser(request, app);
  reply = '{"items":[],"note":""}';
  const none = await agent.post("/api/meals/estimate").send({ description: "my car is blue" }).expect(422);
  assert.match(none.body.error, /couldn't find any food/);

  reply = "Sorry, I can't help with that.";
  const garbled = await agent.post("/api/meals/estimate").send({ description: "rice" }).expect(502);
  assert.match(garbled.body.error, /couldn't read/);

  await agent.post("/api/meals/estimate").send({ description: " " }).expect(400);
  await agent.post("/api/meals/estimate").send({ description: "x".repeat(501) }).expect(400);
  await agent.post("/api/meals/estimate").send({ description: "rice", extra: 1 }).expect(400);
  await request(app).post("/api/meals/estimate").send({ description: "rice" }).expect(401);
});

test("JSON extraction and cleaning", () => {
  assert.deepEqual(extractJson('text {"a":1} more'), { a: 1 });
  assert.equal(extractJson("no json"), null);
  assert.equal(extractJson("{broken"), null);
  assert.deepEqual(cleanEstimate(null), { items: [], note: "" });
  const many = cleanEstimate({ items: Array.from({ length: 20 }, (_, i) => ({ name: `Item ${i}`, calories: 10 })) });
  assert.equal(many.items.length, 12, "at most 12 items");
  const nested = cleanEstimate({ items: [{ name: "  Pho   bo ", nutrients: { calories: "450", protein: 25 } }] });
  assert.deepEqual(nested.items[0], { name: "Pho bo", servingLabel: "1 serving", nutrients: { calories: 450, protein: 25 } });
});

// Sign-up email check, with a fake DNS resolver (no internet needed).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp } from "./helpers.js";
import { setResolverForTests } from "../src/services/emailCheck.js";

const err = (code) => Object.assign(new Error(code), { code });
const DNS = {
  "realmail.com": { mx: [{ exchange: "mx1.realmail.com", priority: 10 }] },
  "no-mail.com": { mx: [{ exchange: "", priority: 0 }] }, // null MX, like example.com
  "a-only.com": { mx: err("ENODATA"), a: ["203.0.113.7"] }, // no MX, but an address
  "madeup-domain-123.xyz": { mx: err("ENOTFOUND"), a: err("ENOTFOUND") },
  "flaky-dns.com": { mx: err("ESERVFAIL") },
};
let lookups = 0;
const fake = {
  async resolveMx(domain) {
    lookups += 1;
    const r = DNS[domain]?.mx ?? err("ENOTFOUND");
    if (r instanceof Error) throw r;
    return r;
  },
  async resolve4(domain) {
    const r = DNS[domain]?.a ?? err("ENOTFOUND");
    if (r instanceof Error) throw r;
    return r;
  },
};

let app;
before(async () => {
  app = await startTestApp();
  setResolverForTests(fake);
});
after(async () => {
  setResolverForTests(null);
  await stopTestApp();
});

let n = 0;
const register = (email) => request(app).post("/api/auth/register").send({ name: "Test", email: email.replace("@", `${++n}@`), password: "secret123" });

test("real domains are accepted", async () => {
  await register("someone@realmail.com").expect(201);
  await register("someone@a-only.com").expect(201); // mail goes to the domain's own address
});

test("domains that can't receive mail are refused next to the field", async () => {
  const noMail = await register("someone@no-mail.com").expect(400);
  assert.match(noMail.body.fields.email, /no-mail\.com can't receive email/);
  const madeUp = await register("someone@madeup-domain-123.xyz").expect(400);
  assert.match(madeUp.body.fields.email, /can't receive email/);
});

test("typos of big providers get a suggestion", async () => {
  const res = await request(app).post("/api/auth/register").send({ name: "Test", email: "maria.santos@gmial.com", password: "secret123" }).expect(400);
  assert.equal(res.body.fields.email, "Did you mean maria.santos@gmail.com?");
  await register("x@hotmail.con").expect(400);
});

test("throwaway inboxes are refused", async () => {
  const res = await register("x@mailinator.com").expect(400);
  assert.match(res.body.fields.email, /temporary inbox/);
});

test("DNS trouble lets the sign-up through instead of blocking a real person", async () => {
  await register("someone@flaky-dns.com").expect(201);
});

test("results are cached", async () => {
  const before = lookups;
  await register("again@realmail.com").expect(201);
  await register("again@realmail.com").expect(201);
  assert.equal(lookups, before, "realmail.com was looked up once, earlier");
});

test("the demo account doesn't go through the check", async () => {
  await request(app).post("/api/auth/demo").expect(201);
});

import crypto from "node:crypto";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env.js";
import { COOKIE_NAME } from "./auth.js";

const isTest = env.NODE_ENV === "test";
const message = (text) => ({ error: text });
const base = { standardHeaders: "draft-8", legacyHeaders: false };

// Some hosts (Vercel behind the Netlify proxy) only see the proxy's IP, which many users
// share. So logged-in requests are counted per session, and only anonymous ones per IP.
const sessionOrIp = (req) => {
  const token = req.cookies?.[COOKIE_NAME];
  return token ? `s:${crypto.createHash("sha256").update(token).digest("hex").slice(0, 32)}` : ipKeyGenerator(req.ip);
};

// Every API route: generous limit that only stops abuse.
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 5 * 60 * 1000,
  limit: isTest ? 10000 : 1000,
  keyGenerator: sessionOrIp,
  message: message("Too many requests. Please slow down."),
});

// Login: counts only failed attempts, per IP + email, to stop password guessing.
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email || "").toLowerCase()}`,
  message: message("Too many failed logins. Please wait 15 minutes and try again."),
});

export const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 30,
  message: message("Too many new accounts right now. Please try again later."),
});

export const demoLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 20,
  message: message("Too many demo accounts right now. Please try again later."),
});

// AI coach calls cost money/quota, so each user gets 20 per 10 minutes.
export const coachLimiter = rateLimit({
  ...base,
  windowMs: 10 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => `user:${req.user?.id}`,
  message: message("You've asked the coach a lot recently. Try again in a few minutes."),
});

// Meal estimates use the same AI quota as the coach: 30 per user every 10 minutes.
export const estimateLimiter = rateLimit({
  ...base,
  windowMs: 10 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => `estimate:${req.user?.id}`,
  message: message("You've made a lot of estimates recently. Try again in a few minutes, or use Quick add."),
});

// Code checks and resends: per user, on top of the 5-tries-per-code rule.
export const verifyLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 30,
  keyGenerator: (req) => `verify:${req.user?.id}`,
  message: message("Too many attempts. Please wait 15 minutes and try again."),
});

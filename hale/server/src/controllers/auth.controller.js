import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { User } from "../models/index.js";
import { conflict, unauthorized, notFound, fieldError, HttpError } from "../lib/httpError.js";
import { issueCode, checkCode, resendWaitSec, VerificationError, UNVERIFIED_HOLD_MIN, RESEND_AFTER_SEC } from "../services/verification.js";
import { MailError } from "../services/mailer.js";
import { emailDomainProblem } from "../services/emailCheck.js";
import { setSessionCookie, clearSessionCookie } from "../middleware/auth.js";
import { applyAutoTargets } from "../services/nutrition.js";
import { seedDemoData, DEMO_PROFILE } from "../services/demo.js";
import { purgeOldDemoUsers } from "../services/account.js";

export const BCRYPT_ROUNDS = 10;
// Compared against when the email doesn't exist, so a wrong email and a wrong
// password take the same time (attackers can't discover registered emails).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

export async function register(req, res) {
  const { name, email, password } = req.valid.body;
  const problem = await emailDomainProblem(email);
  if (problem) throw fieldError({ email: problem }, problem);
  const existing = await User.findOne({ email });
  if (existing) {
    // An old sign-up that was never verified doesn't keep the address: whoever owns the
    // inbox can sign up again. A recent one is left alone so its owner can finish.
    const stale = existing.emailVerified === false && Date.now() - existing.createdAt.getTime() > UNVERIFIED_HOLD_MIN * 60 * 1000;
    if (!stale) {
      throw conflict(existing.emailVerified === false ? "This email is waiting for its verification code. Check the inbox (and spam), or log in to get a new code." : "An account with this email already exists.");
    }
    await User.deleteOne({ _id: existing._id });
  }
  const user = new User({ name, email, passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS), emailVerified: false, lastLoginAt: new Date() });
  applyAutoTargets(user);
  await user.save();
  try {
    await issueCode(user);
  } catch (err) {
    // No email, no account: remove it so the address isn't stuck.
    await User.deleteOne({ _id: user._id });
    if (err instanceof MailError) throw new HttpError(502, err.message);
    throw err;
  }
  setSessionCookie(res, user._id);
  res.status(201).json({ user: await User.findById(user._id), verification: { sentTo: email, resendIn: RESEND_AFTER_SEC } });
}

/** POST /auth/verify { code } — finishes sign-up. */
export async function verifyEmail(req, res) {
  const user = await User.findById(req.user._id).select("+verification");
  if (user.emailVerified !== false) return res.json({ user });
  try {
    await checkCode(user, req.valid.body.code);
  } catch (err) {
    if (err instanceof VerificationError) throw Object.assign(new HttpError(err.status, err.message), { fields: { code: err.message } });
    throw err;
  }
  res.json({ user: await User.findById(user._id) });
}

/** POST /auth/cancel-signup — wrong email typed: removes the unverified account and logs out. */
export async function cancelSignup(req, res) {
  if (req.user.emailVerified !== false) throw new HttpError(400, "Your email is already verified.");
  await User.deleteOne({ _id: req.user._id, emailVerified: false });
  clearSessionCookie(res);
  res.status(204).end();
}

/** POST /auth/resend-code — a new code, at most once a minute. */
export async function resendCode(req, res) {
  const user = await User.findById(req.user._id).select("+verification");
  if (user.emailVerified !== false) throw new HttpError(400, "Your email is already verified.");
  const wait = resendWaitSec(user);
  if (wait > 0) throw new HttpError(429, `Please wait ${wait} seconds before asking for another code.`);
  try {
    await issueCode(user);
  } catch (err) {
    if (err instanceof MailError) throw new HttpError(502, err.message);
    throw err;
  }
  res.json({ sentTo: user.email, resendIn: RESEND_AFTER_SEC });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized("Incorrect email or password.");
  user.lastLoginAt = new Date();
  await user.save();
  setSessionCookie(res, user._id);
  res.json({ user });
}

export function logout(_req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

export async function me(req, res) {
  if (req.user.emailVerified !== false) return res.json({ user: req.user });
  const withCode = await User.findById(req.user._id).select("+verification");
  res.json({ user: req.user, verification: { sentTo: req.user.email, resendIn: resendWaitSec(withCode) } });
}

/** "Try the demo": a temporary account with 30 days of sample data. */
export async function startDemo(req, res) {
  if (!env.DEMO_ENABLED) throw notFound("The demo is turned off on this server.");
  await purgeOldDemoUsers(24);
  const id = crypto.randomBytes(6).toString("hex");
  const user = new User({
    name: "Alex",
    email: `demo-${id}@demo.invalid`,
    passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), BCRYPT_ROUNDS),
    isDemo: true,
    emailVerified: true,
    onboarded: true,
    profile: DEMO_PROFILE,
    lastLoginAt: new Date(),
  });
  applyAutoTargets(user);
  await user.save();
  await seedDemoData(user._id, { today: req.today });
  setSessionCookie(res, user._id);
  res.status(201).json({ user: await User.findById(user._id) });
}

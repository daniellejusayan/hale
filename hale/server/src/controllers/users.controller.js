import bcrypt from "bcryptjs";
import { User, DailyLog } from "../models/index.js";
import { unauthorized, fieldError } from "../lib/httpError.js";
import { profileHealthErrors } from "../services/health.js";
import { setSessionCookie, clearSessionCookie } from "../middleware/auth.js";
import { applyAutoTargets, suggestTargets, DEFAULT_TARGETS } from "../services/nutrition.js";
import { deleteUserData, exportUserData } from "../services/account.js";
import { BCRYPT_ROUNDS } from "./auth.controller.js";

/** PATCH /users/me — partial update of name, profile and preferences. */
export async function updateMe(req, res) {
  const { name, profile, preferences, onboarded } = req.valid.body;
  const user = req.user;
  const oldWeight = user.profile?.weightKg;

  if (name !== undefined) user.name = name;
  if (onboarded !== undefined) user.onboarded = onboarded;
  // Set nested fields one by one so a partial update doesn't wipe the others.
  for (const [key, value] of Object.entries(profile || {})) user.set(`profile.${key}`, value === null ? undefined : value);
  for (const [key, value] of Object.entries(preferences || {})) {
    if (key === "notifications") {
      for (const [k, v] of Object.entries(value)) user.set(`preferences.notifications.${k}`, v);
    } else user.set(`preferences.${key}`, value);
  }

  // Safety checks need the merged profile (e.g. a new goal with the saved height and weight).
  const healthErrors = profileHealthErrors(user.profile, profile || {});
  if (Object.keys(healthErrors).length) throw fieldError(healthErrors);

  applyAutoTargets(user);
  await user.save();

  // A new body weight is also recorded in today's log, so it shows on the weight chart.
  const newWeight = user.profile?.weightKg;
  if (newWeight && newWeight !== oldWeight) {
    await DailyLog.findOneAndUpdate(
      { user: user._id, day: req.today },
      { $set: { weightKg: newWeight } },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }
  res.json({ user });
}

/** GET /users/me/targets — current targets plus the recommendation from the profile. */
export function getTargets(req, res) {
  res.json({ targets: req.user.targets, suggested: suggestTargets(req.user.profile, req.today), defaults: DEFAULT_TARGETS });
}

/** PUT /users/me/targets — { mode: "auto" } or { mode: "custom", calories, protein, ... } */
export async function updateTargets(req, res) {
  const { mode, ...values } = req.valid.body;
  const user = req.user;
  if (mode === "auto") {
    user.targets = { mode: "auto" };
  } else {
    const current = user.targets?.toObject?.() ?? {};
    user.targets = { ...DEFAULT_TARGETS, ...current, ...values, mode: "custom" };
  }
  applyAutoTargets(user);
  await user.save();
  res.json({ user });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw unauthorized("Your current password is incorrect.");
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();
  setSessionCookie(res, user._id);
  res.json({ ok: true });
}

export async function deleteMe(req, res) {
  const user = await User.findById(req.user._id).select("+passwordHash");
  // Demo accounts have a random password nobody knows, so they skip this check.
  if (!user.isDemo && !(await bcrypt.compare(req.valid.body.password || "", user.passwordHash))) {
    throw unauthorized("Password is incorrect.");
  }
  await deleteUserData(user._id);
  clearSessionCookie(res);
  res.status(204).end();
}

export async function exportMe(req, res) {
  const data = await exportUserData(req.user._id);
  res.setHeader("Content-Disposition", `attachment; filename="hale-export-${req.today}.json"`);
  res.json(data);
}

import crypto from "node:crypto";
import { env } from "../config/env.js";
import { sendEmail } from "./mailer.js";

// Sign-up email verification: a 6-digit code sent to the address.
export const CODE_TTL_MIN = 15;
export const MAX_ATTEMPTS = 5;
export const RESEND_AFTER_SEC = 60;
// An unverified sign-up older than this can be replaced by a new sign-up with the same
// email, so a stranger typing your address can't lock you out of it.
export const UNVERIFIED_HOLD_MIN = 60;

export class VerificationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Only a keyed hash of the code is stored, never the code itself.
const hashCode = (userId, code) => crypto.createHmac("sha256", env.JWT_SECRET).update(`${userId}:${code}`).digest("hex");

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Seconds until another code may be sent (0 = now). */
export function resendWaitSec(user, now = Date.now()) {
  const sent = user.verification?.sentAt?.getTime?.();
  if (!sent) return 0;
  return Math.max(0, Math.ceil((sent + RESEND_AFTER_SEC * 1000 - now) / 1000));
}

/** Creates a new code, saves its hash on the user (loaded with +verification) and emails it. */
export async function issueCode(user) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  user.verification = {
    codeHash: hashCode(user._id, code),
    expiresAt: new Date(Date.now() + CODE_TTL_MIN * 60 * 1000),
    attempts: 0,
    sentAt: new Date(),
  };
  await user.save();
  const first = user.name.split(" ")[0];
  await sendEmail({
    to: user.email,
    subject: `Your Hale code: ${code}`,
    text: `Hi ${first},\n\nYour Hale verification code is ${code}\n\nIt expires in ${CODE_TTL_MIN} minutes. Enter it in Hale to finish creating your account.\n\nIf you didn't sign up for Hale, you can ignore this email: the account won't be activated.`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a2421;max-width:480px">
<p>Hi ${escapeHtml(first)},</p>
<p>Your Hale verification code is</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:16px 0">${code}</p>
<p>It expires in ${CODE_TTL_MIN} minutes. Enter it in Hale to finish creating your account.</p>
<p style="color:#5b6b66;font-size:14px">If you didn't sign up for Hale, you can ignore this email: the account won't be activated.</p>
</div>`,
  });
  return code;
}

/** Checks a code for a user loaded with +verification. Marks the email verified on success. */
export async function checkCode(user, code) {
  const v = user.verification;
  if (!v?.codeHash) throw new VerificationError("Ask for a new code first.");
  if (v.expiresAt < new Date()) throw new VerificationError("This code has expired. Ask for a new one.");
  if (v.attempts >= MAX_ATTEMPTS) throw new VerificationError("Too many wrong tries. Ask for a new code.", 429);

  const expected = Buffer.from(v.codeHash, "hex");
  const given = Buffer.from(hashCode(user._id, code), "hex");
  if (!crypto.timingSafeEqual(expected, given)) {
    user.verification.attempts = v.attempts + 1;
    await user.save();
    const left = MAX_ATTEMPTS - user.verification.attempts;
    throw new VerificationError(left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong tries. Ask for a new code.", left > 0 ? 400 : 429);
  }
  user.emailVerified = true;
  user.verification = undefined;
  await user.save();
}

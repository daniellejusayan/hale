import jwt from "jsonwebtoken";
import { env, isProd } from "../config/env.js";
import { User } from "../models/index.js";
import { unauthorized } from "../lib/httpError.js";

export const COOKIE_NAME = "hale_session";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: "HS256" });
}

// The token lives in an httpOnly cookie: JavaScript in the page cannot read it,
// so an XSS bug cannot steal it. SameSite=Lax stops other sites from sending it
// with their requests (CSRF protection). Secure = HTTPS only in production.
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: isProd,
  path: "/",
  maxAge: MAX_AGE_MS,
};

export function setSessionCookie(res, userId) {
  res.cookie(COOKIE_NAME, signToken(userId), cookieOptions);
}

export function clearSessionCookie(res) {
  const { maxAge, ...rest } = cookieOptions;
  res.clearCookie(COOKIE_NAME, rest);
}

/** After requireAuth: the account's email must be verified (403 with code EMAIL_NOT_VERIFIED). */
export function requireVerified(req, res, next) {
  if (req.user?.emailVerified === false) {
    return res.status(403).json({ error: "Please verify your email first. We sent a code to " + req.user.email + ".", code: "EMAIL_NOT_VERIFIED" });
  }
  next();
}

/** Requires a valid session. Puts the logged-in user on req.user. */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw unauthorized("Your session has expired. Please log in again.");
  }
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized("Account not found. Please log in again.");
  req.user = user;
  next();
}

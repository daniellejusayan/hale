import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { loginLimiter, registerLimiter, demoLimiter, verifyLimiter } from "../middleware/rateLimits.js";
import * as auth from "../controllers/auth.controller.js";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254));

// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected.
export const passwordRule = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((p) => Buffer.byteLength(p, "utf8") <= 72, "Use at most 72 characters")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Include at least one letter and one number");

const registerBody = z.object({ name: z.string().trim().min(1, "Enter your name").max(60), email, password: passwordRule }).strict();
const verifyBody = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email") }).strict();
const loginBody = z.object({ email, password: z.string().min(1, "Enter your password").max(200) }).strict();

const router = Router();
router.post("/register", registerLimiter, validate({ body: registerBody }), auth.register);
router.post("/login", loginLimiter, validate({ body: loginBody }), auth.login);
router.post("/logout", auth.logout);
router.get("/me", requireAuth, auth.me);
router.post("/demo", demoLimiter, auth.startDemo);
router.post("/verify", requireAuth, verifyLimiter, validate({ body: verifyBody }), auth.verifyEmail);
router.post("/resend-code", requireAuth, verifyLimiter, auth.resendCode);
router.post("/cancel-signup", requireAuth, auth.cancelSignup);

export default router;

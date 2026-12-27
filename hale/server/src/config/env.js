import { z } from "zod";

// Every setting the server reads, validated once at start-up.
// A typo or a missing secret stops the server with a clear message
// instead of failing later in a confusing way.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required (your MongoDB Atlas connection string)"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  // Comma-separated list of front-end origins allowed by CORS (local dev, previews).
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  // How many proxies sit in front of the app (Vercel = 1; a plain server behind the Netlify proxy = 2).
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // "Try the demo" creates a temporary account filled with sample data.
  DEMO_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  // Optional AI coach (any OpenAI-compatible chat completions API).
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.url().default("https://generativelanguage.googleapis.com/v1beta/openai"),
  AI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  // Email for sign-up verification codes, sent with Brevo's HTTP API (works on free hosts
  // that block SMTP). Without a key, codes are printed in the server log.
  BREVO_API_KEY: z.string().optional(),
  EMAIL_FROM: z.union([z.email(), z.literal("")]).optional(),
  EMAIL_FROM_NAME: z.string().default("Hale"),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (parsed.success) return parsed.data;
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
  const message = `Invalid environment configuration:\n${lines.join("\n")}`;
  if (process.env.NODE_ENV === "test") throw new Error(message);
  console.error(message);
  console.error("Copy server/.env.example to server/.env and fill in the values.");
  process.exit(1);
}

export const env = load();
// Deployed on Vercel (live or preview) counts as production even if NODE_ENV wasn't set,
// so cookies are always Secure and server errors never show their details there.
export const isProd = env.NODE_ENV === "production" || ["production", "preview"].includes(process.env.VERCEL_ENV);
export const coachEnabled = Boolean(env.AI_API_KEY && env.AI_API_KEY.trim());
export const emailEnabled = Boolean(env.BREVO_API_KEY?.trim() && env.EMAIL_FROM);

// Runs after `vite build`. Writes dist/_redirects for Netlify:
//  1. /api/*  -> your Render API (a proxy, so the browser sees one site and the
//     httpOnly login cookie is a normal first-party cookie)
//  2. /*      -> index.html, so React Router can handle every page URL
import { writeFileSync } from "node:fs";

const origin = (process.env.API_ORIGIN || "").trim().replace(/\/+$/, "");
const rules = [];

if (origin) {
  if (!/^https?:\/\/[^/]+$/.test(origin)) {
    console.error(`API_ORIGIN must look like https://your-api.onrender.com (got "${origin}")`);
    process.exit(1);
  }
  rules.push(`/api/*  ${origin}/api/:splat  200!`);
} else if (process.env.NETLIFY) {
  console.error(
    "API_ORIGIN is not set. In Netlify open Site configuration > Environment variables and add\n" +
      "API_ORIGIN = https://<your-render-service>.onrender.com, then redeploy.",
  );
  process.exit(1);
} else {
  console.warn("API_ORIGIN not set: skipping the /api proxy rule (fine for a local build).");
}

rules.push("/*  /index.html  200");
writeFileSync("dist/_redirects", `${rules.join("\n")}\n`);
console.log(`Wrote dist/_redirects:\n${rules.join("\n")}`);

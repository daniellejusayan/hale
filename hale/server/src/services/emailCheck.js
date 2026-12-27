import dns from "node:dns/promises";
import { env } from "../config/env.js";

// Sign-up check: can this email's domain receive mail at all? It catches made-up domains,
// typos of big providers and throwaway inboxes. It can't prove the inbox belongs to the
// person (only an emailed code can do that).

// Common throwaway-inbox services. Not complete: new ones appear all the time.
export const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "grr.la", "10minutemail.com",
  "10minutemail.net", "temp-mail.org", "temp-mail.io", "tempmail.com", "tempmailo.com", "tempail.com", "yopmail.com",
  "yopmail.net", "trashmail.com", "trashmail.de", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc",
  "throwawaymail.com", "fakeinbox.com", "mailnesia.com", "mintemail.com", "emailondeck.com", "mohmal.com",
  "burnermail.io", "moakt.com", "mytemp.email", "1secmail.com", "spamgourmet.com", "mailcatch.com", "tempr.email",
  "discard.email", "inboxkitten.com", "mailpoof.com", "emailfake.com", "tmail.ws", "minuteinbox.com",
]);

// Frequent typos of big providers → the domain the person probably meant.
const TYPOS = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gmaill.com": "gmail.com",
  "gnail.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.con": "hotmail.com", "hotmail.co": "hotmail.com",
  "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com", "outlook.con": "outlook.com", "outllook.com": "outlook.com",
  "iclod.com": "icloud.com", "icloud.con": "icloud.com",
};

const TIMEOUT_MS = 4000;
const CACHE_MS = 60 * 60 * 1000;
const cache = new Map(); // domain -> { result, at }

let resolver = null; // tests can swap in a fake
export function setResolverForTests(fake) {
  resolver = fake;
  cache.clear();
}

const withTimeout = (promise) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), TIMEOUT_MS))]);

const NOT_FOUND = new Set(["ENOTFOUND", "ENODATA", "NXDOMAIN"]);

/** "yes" | "no" | "unknown" (DNS trouble: let the sign-up through rather than block real people). */
async function domainAcceptsMail(domain) {
  const r = resolver ?? dns;
  try {
    const mx = await withTimeout(r.resolveMx(domain));
    // A "null MX" (a single record pointing at ".") means the domain accepts no mail (RFC 7505).
    if (mx.length === 1 && (mx[0].exchange === "" || mx[0].exchange === ".")) return "no";
    if (mx.length) return "yes";
  } catch (err) {
    if (!NOT_FOUND.has(err.code)) return "unknown";
  }
  // No MX records: mail may still go to the domain's own address (RFC 5321 "implicit MX").
  try {
    const a = await withTimeout(r.resolve4(domain));
    return a.length ? "yes" : "no";
  } catch (err) {
    return NOT_FOUND.has(err.code) ? "no" : "unknown";
  }
}

/**
 * Returns null when the email is fine, or a message to show next to the field.
 * Skipped in tests unless a fake resolver is set, so the suite never needs the internet.
 */
export async function emailDomainProblem(email) {
  const domain = String(email).split("@").pop().toLowerCase();
  const local = String(email).slice(0, String(email).lastIndexOf("@"));
  if (TYPOS[domain]) return `Did you mean ${local}@${TYPOS[domain]}?`;
  if (DISPOSABLE_DOMAINS.has(domain)) return "Please use your own email address, not a temporary inbox.";
  if (env.NODE_ENV === "test" && !resolver) return null;

  const hit = cache.get(domain);
  let result = hit && Date.now() - hit.at < CACHE_MS ? hit.result : null;
  if (!result) {
    result = await domainAcceptsMail(domain);
    if (result !== "unknown") cache.set(domain, { result, at: Date.now() });
    if (cache.size > 5000) cache.delete(cache.keys().next().value);
  }
  return result === "no" ? `${domain} can't receive email. Check the address for typos.` : null;
}

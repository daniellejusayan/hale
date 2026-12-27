import { env, emailEnabled } from "../config/env.js";

// Messages "sent" while testing, so tests can read the verification code.
export const outbox = [];

export class MailError extends Error {}

/**
 * Sends one email. With BREVO_API_KEY and EMAIL_FROM set, it goes through Brevo's
 * HTTP API (port 443, so it also works on hosts that block SMTP). Without them the
 * message is printed in the server log, which is enough for local development.
 */
export async function sendEmail({ to, subject, text, html }) {
  if (env.NODE_ENV === "test") {
    outbox.push({ to, subject, text, html });
    return;
  }
  if (!emailEnabled) {
    console.log(`\n--- Email (not sent: set BREVO_API_KEY and EMAIL_FROM to send real email) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---\n`);
    return;
  }

  let res;
  try {
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "api-key": env.BREVO_API_KEY.trim() },
      body: JSON.stringify({
        sender: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new MailError("Couldn't reach the email service. Please try again.");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`Email provider error ${res.status}: ${detail.slice(0, 300)}`);
    throw new MailError("The email couldn't be sent. Please try again in a minute.");
  }
}

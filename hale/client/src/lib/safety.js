// Crisis-language detection. When someone writes about suicide or self-harm, Hale answers
// with a fixed, caring message and real help instead of waiting on an AI model, which can
// be slow, rate-limited or give a helpline for the wrong country.
// Copy of server/src/services/safety.js, used to offer support right after a journal entry.
// Checked in the browser only: the journal text isn't sent anywhere for this.

const CRISIS_PATTERNS = [
  /\bsuicid(e|al)\b/i,
  /\bkill(ing)?\s+my\s*self\b/i,
  /\b(end|ending|take|taking)\s+my\s+(own\s+)?life\b/i,
  /\b(want|wanna|wish)\s+(to\s+)?(be\s+)?dead\b/i,
  /\b(want|wanna|wish)\s+(to\s+)?die\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\b(don'?t|do\s+not)\s+want\s+to\s+(live|be\s+alive|exist)\b/i,
  /\bno\s+(reason|point)\s+(to|in)\s+(live|living|go(ing)?\s+on)\b/i,
  /\b(self[-\s]?harm(ing)?|hurt(ing)?\s+my\s*self|cut(ting)?\s+my\s*self)\b/i,
  /\boverdos(e|ing)\b/i,
  /\bwant\s+to\s+disappear\b/i,
];

/** True when the text mentions suicide, self-harm or wanting to die. */
export function mentionsCrisis(text) {
  if (!text || typeof text !== "string") return false;
  return CRISIS_PATTERNS.some((re) => re.test(text));
}

export const HELPLINE_URL = "https://findahelpline.com";

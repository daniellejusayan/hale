// Crisis-language detection. When someone writes about suicide or self-harm, Hale answers
// with a fixed, caring message and real help instead of waiting on an AI model, which can
// be slow, rate-limited or give a helpline for the wrong country.
// Kept in step with client/src/lib/safety.js (used for journal notes).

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

export const CRISIS_REPLY = `I'm really sorry you're feeling this way. You don't have to go through it alone, and talking to someone can help right now.

- If you might act on these thoughts, or you're in danger, call your local emergency number now or go to the nearest emergency department.
- To talk to someone today, find a free, confidential helpline in your country at ${HELPLINE_URL}. You can call, text or chat, often 24 hours a day.
- If you can, tell someone you trust how you're feeling, and ask them to stay with you.

I'm an app, so I can't give you the support you deserve, but the people on those lines can. Your wellbeing matters more than any goal in here.`;

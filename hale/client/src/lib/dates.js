// Days are "YYYY-MM-DD" strings in the user's local time zone.
const pad = (n) => String(n).padStart(2, "0");

export const toDay = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const todayLocal = () => toDay(new Date());

export function parseDay(day) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day, n) {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

export function isValidDay(day) {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && toDay(parseDay(day)) === day;
}

export const formatDay = (day, options = { weekday: "long", day: "numeric", month: "long" }) =>
  parseDay(day).toLocaleDateString("en-GB", options);

export const shortDay = (day) => parseDay(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const weekdayLetter = (day) => parseDay(day).toLocaleDateString("en-GB", { weekday: "narrow" });

/** "Today", "Yesterday" or "Mon 14 Dec". */
export function relativeDay(day) {
  const today = todayLocal();
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  if (day === addDays(today, 1)) return "Tomorrow";
  return parseDay(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export const timeAgo = (iso) => {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

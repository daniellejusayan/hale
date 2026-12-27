// All daily data is keyed by a calendar "day" string such as "2026-12-20".
// The browser decides which day it is for the user (their local time zone),
// so the server only does simple calendar maths on these strings (in UTC).

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDay(value) {
  if (typeof value !== "string" || !DAY_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function todayUTC() {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(day) {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

export function startOfWeek(day, weekStartsOn = 1) {
  const delta = (weekday(day) - weekStartsOn + 7) % 7;
  return addDays(day, -delta);
}

export function eachDay(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

export function ageOn(birthDate, day) {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const ref = new Date(`${day}T00:00:00Z`);
  let age = ref.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday =
    ref.getUTCMonth() < b.getUTCMonth() ||
    (ref.getUTCMonth() === b.getUTCMonth() && ref.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function fmt(n, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export const round = (n, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/** 95 → "1 h 35 min", 40 → "40 min" */
export function fmtMinutes(min) {
  if (min === null || min === undefined) return "–";
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** 7.5 → "7 h 30 min" */
export function fmtHours(hours) {
  if (hours === null || hours === undefined) return "–";
  return fmtMinutes(hours * 60);
}

export const percent = (value, target) => (target > 0 ? Math.round((value / target) * 100) : 0);

export const capitalize = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

export const plural = (n, word, many = `${word}s`) => `${fmt(n)} ${n === 1 ? word : many}`;

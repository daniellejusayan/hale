export const round = (n, digits = 0) => {
  if (n === null || n === undefined || Number.isNaN(n)) return n;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

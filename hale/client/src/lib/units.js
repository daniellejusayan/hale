// Everything is stored in metric. These helpers convert at the edges of the UI
// when the user prefers imperial units.
import { fmt, round } from "./format.js";

const LB_PER_KG = 2.20462262;
const MI_PER_KM = 0.621371192;
const FLOZ_PER_ML = 0.0338140227;
const IN_PER_CM = 0.393700787;

export const isImperial = (units) => units === "imperial";

export const weightUnit = (u) => (isImperial(u) ? "lb" : "kg");
export const toDisplayWeight = (kg, u) => (kg == null ? null : round(isImperial(u) ? kg * LB_PER_KG : kg, 1));
export const fromDisplayWeight = (v, u) => (v == null || v === "" ? null : round(isImperial(u) ? Number(v) / LB_PER_KG : Number(v), 2));
export const fmtWeight = (kg, u) => (kg == null ? "–" : `${fmt(toDisplayWeight(kg, u), 1)} ${weightUnit(u)}`);

export const distanceUnit = (u) => (isImperial(u) ? "mi" : "km");
export const toDisplayDistance = (km, u) => (km == null ? null : round(isImperial(u) ? km * MI_PER_KM : km, 2));
export const fromDisplayDistance = (v, u) => (v == null || v === "" ? null : round(isImperial(u) ? Number(v) / MI_PER_KM : Number(v), 3));
export const fmtDistance = (km, u) => (km == null ? "–" : `${fmt(toDisplayDistance(km, u), 1)} ${distanceUnit(u)}`);

export const waterUnit = (u) => (isImperial(u) ? "fl oz" : "ml");
export const toDisplayWater = (ml, u) => (ml == null ? null : round(isImperial(u) ? ml * FLOZ_PER_ML : ml, isImperial(u) ? 0 : 0));
export const fromDisplayWater = (v, u) => (v == null || v === "" ? null : Math.round(isImperial(u) ? Number(v) / FLOZ_PER_ML : Number(v)));
export function fmtWater(ml, u) {
  if (ml == null) return "–";
  if (isImperial(u)) return `${fmt(ml * FLOZ_PER_ML)} fl oz`;
  return ml >= 1000 ? `${fmt(ml / 1000, 2)} L` : `${fmt(ml)} ml`;
}
/** The quick-add glass: 250 ml, or 8 fl oz (≈ 237 ml) for imperial users. */
export const glassMl = (u) => (isImperial(u) ? 237 : 250);

export function cmToFeetInches(cm) {
  if (cm == null) return { ft: "", inch: "" };
  const total = cm * IN_PER_CM;
  let ft = Math.floor(total / 12);
  let inch = Math.round(total - ft * 12);
  if (inch === 12) {
    ft += 1;
    inch = 0;
  }
  return { ft, inch };
}
export const feetInchesToCm = (ft, inch) => round((Number(ft || 0) * 12 + Number(inch || 0)) / IN_PER_CM, 1);
export function fmtHeight(cm, u) {
  if (cm == null) return "–";
  if (!isImperial(u)) return `${fmt(cm)} cm`;
  const { ft, inch } = cmToFeetInches(cm);
  return `${ft} ft ${inch} in`;
}

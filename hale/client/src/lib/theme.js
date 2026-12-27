// Light / dark / system theme. The choice is saved on the account and cached in
// localStorage so public/theme-init.js can apply it before the first paint.
const media = () => window.matchMedia("(prefers-color-scheme: dark)");
let current = "system";
const listeners = new Set();

function paint() {
  const dark = current === "dark" || (current === "system" && media().matches);
  document.documentElement.classList.toggle("dark", dark);
  listeners.forEach((fn) => fn(dark));
}

export function applyTheme(pref = "system") {
  current = pref;
  try {
    localStorage.setItem("hale:theme", pref);
  } catch {
    // storage can be blocked; the theme still applies for this visit
  }
  paint();
}

export function initTheme() {
  try {
    current = localStorage.getItem("hale:theme") || "system";
  } catch {
    current = "system";
  }
  media().addEventListener("change", () => current === "system" && paint());
  paint();
}

/** Lets charts redraw with the right colours when the theme changes. */
export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const isDark = () => document.documentElement.classList.contains("dark");

import { useEffect, useState } from "react";
import { get } from "../lib/api.js";

// Activity types, goal metrics, nutrient lists... loaded once and shared.
let cache = null;
let pending = null;

export function loadMeta() {
  if (cache) return Promise.resolve(cache);
  pending ??= get("/meta").then((m) => (cache = m)).finally(() => (pending = null));
  return pending;
}

export function useMeta() {
  const [meta, setMeta] = useState(cache);
  useEffect(() => {
    if (!cache) loadMeta().then(setMeta).catch(() => {});
  }, []);
  return meta;
}

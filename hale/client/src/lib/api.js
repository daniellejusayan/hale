import { todayLocal } from "./dates.js";

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

// Free hosting puts the server to sleep after ~15 idle minutes. While it wakes up
// the proxy answers with a non-JSON error (or the request fails), so safe GET
// requests wait and try again, and a banner explains the delay.
const wakeListeners = new Set();
export function onServerWaking(listener) {
  wakeListeners.add(listener);
  return () => wakeListeners.delete(listener);
}
const setWaking = (value) => wakeListeners.forEach((fn) => fn(value));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Calls the API. Always sends the user's local date (X-Client-Day) so the server
 * knows what "today" means for them. The login cookie is sent automatically.
 */
export async function api(path, { method = "GET", body, signal } = {}) {
  const canRetry = method === "GET";
  const started = Date.now();
  for (let attempt = 1; ; attempt += 1) {
    let res = null;
    try {
      res = await fetch(`/api${path}`, {
        method,
        credentials: "same-origin",
        signal,
        headers: {
          "X-Client-Day": todayLocal(),
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      if (err.name === "AbortError") throw err;
    }

    const isJson = res?.headers.get("content-type")?.includes("application/json");
    const sleeping = !res || ([502, 503, 504].includes(res.status) && !isJson);
    if (sleeping && canRetry && Date.now() - started < 90_000) {
      setWaking(true);
      await sleep(Math.min(1500 * attempt, 6000));
      continue;
    }
    setWaking(false);

    if (!res) throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
    if (sleeping) throw new ApiError(res.status, "The server is starting up. Please try again in a few seconds.");
    if (res.status === 204) return null;
    const data = isJson ? await res.json() : null;
    if (!res.ok) throw new ApiError(res.status, data?.error || `Request failed (${res.status}).`, data?.fields);
    return data;
  }
}

export const get = (path, opts) => api(path, opts);
export const post = (path, body) => api(path, { method: "POST", body: body ?? {} });
export const put = (path, body) => api(path, { method: "PUT", body });
export const patch = (path, body) => api(path, { method: "PATCH", body });
export const del = (path) => api(path, { method: "DELETE" });

/** Wakes a sleeping server early (called when the app opens). */
export const ping = () => get("/health").catch(() => null);

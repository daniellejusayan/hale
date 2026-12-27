import { isValidDay, todayUTC } from "../lib/dates.js";

/**
 * The browser sends its local date in the "X-Client-Day" header, so "today"
 * means the user's today (Bangkok, Manila, New York...) and not the server's.
 */
export function clientDay(req, _res, next) {
  const header = req.get("x-client-day");
  req.today = isValidDay(header) ? header : todayUTC();
  next();
}

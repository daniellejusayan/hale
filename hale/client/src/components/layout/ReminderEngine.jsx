import { useEffect, useRef } from "react";
import { get, post } from "../../lib/api.js";
import { onDataChanged, emitNotificationsChanged } from "../../lib/events.js";
import { todayLocal } from "../../lib/dates.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const LINKS = { workout: "/fitness?new=1", water: "/dashboard", meal: "/nutrition?add=1", checkin: "/mind?checkin=1", sleep: "/mind", custom: "/goals" };
const WINDOW_MIN = 10; // show a reminder up to 10 minutes late (e.g. the tab was asleep)

const firedKey = (id, day) => `hale:fired:${id}:${day}`;
function alreadyFired(id, day) {
  try {
    return localStorage.getItem(firedKey(id, day)) === "1";
  } catch {
    return false;
  }
}
function markFired(id, day) {
  try {
    localStorage.setItem(firedKey(id, day), "1");
  } catch {
    // ignore
  }
}

/**
 * While the app is open, checks reminders every 30 seconds. When one is due it
 * shows an in-app toast, a system notification (if allowed) and saves it to the
 * notification centre. Renders nothing.
 */
export function ReminderEngine() {
  const { user } = useAuth();
  const toast = useToast();
  const reminders = useRef([]);
  const enabled = user?.preferences?.notifications?.reminders !== false;
  const browser = user?.preferences?.notifications?.browser === true;

  useEffect(() => {
    if (!enabled) return undefined;
    const load = () => get("/reminders").then((r) => (reminders.current = r)).catch(() => {});
    load();
    return onDataChanged(load);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const check = () => {
      const now = new Date();
      const day = todayLocal();
      const minutesNow = now.getHours() * 60 + now.getMinutes();
      for (const r of reminders.current) {
        if (!r.enabled || !r.days.includes(now.getDay()) || alreadyFired(r.id, day)) continue;
        const [h, m] = r.time.split(":").map(Number);
        const due = h * 60 + m;
        if (minutesNow < due || minutesNow - due > WINDOW_MIN) continue;
        markFired(r.id, day);
        toast.info(`It's ${r.time}.`, { title: r.title, duration: 10000 });
        if (browser && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification(r.title, { body: "Reminder from Hale", icon: "/favicon.svg", tag: `hale-${r.id}` });
          } catch {
            // some mobile browsers only allow notifications from a service worker
          }
        }
        post("/notifications", { type: "reminder", title: r.title, body: `Reminder at ${r.time}`, link: LINKS[r.type] ?? "/goals" })
          .then(emitNotificationsChanged)
          .catch(() => {});
      }
    };
    check();
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled, browser, toast]);

  return null;
}

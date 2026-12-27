import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, Trophy, AlarmClock, Lightbulb, Info } from "lucide-react";
import { get, patch, post } from "../../lib/api.js";
import { onDataChanged, onNotificationsChanged } from "../../lib/events.js";
import { timeAgo } from "../../lib/dates.js";
import { useToast } from "../../context/ToastContext.jsx";

export const NOTIFICATION_ICONS = { achievement: Trophy, reminder: AlarmClock, insight: Lightbulb, system: Info };

/** Bell with unread count. Checks every minute and after anything is logged. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const seen = useRef(null);
  const toast = useToast();
  const navigate = useNavigate();
  const ref = useRef(null);

  const load = useCallback(async () => {
    try {
      const d = await get("/notifications?limit=8");
      // Celebrate achievements that arrived since the last check.
      if (seen.current) {
        for (const n of d.items) {
          if (!seen.current.has(n.id) && n.type === "achievement" && !n.read) toast.success(n.body, { title: n.title, duration: 6000 });
        }
      }
      seen.current = new Set(d.items.map((n) => n.id));
      setData(d);
    } catch {
      // ignore: the bell simply shows the last known state
    }
  }, [toast]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    const offData = onDataChanged(load);
    const offNotify = onNotificationsChanged(load);
    return () => {
      clearInterval(timer);
      offData();
      offNotify();
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) await patch(`/notifications/${n.id}/read`).catch(() => {});
    load();
    if (n.link) navigate(n.link);
  };

  const readAll = async () => {
    await post("/notifications/read-all").catch(() => {});
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" className="relative inline-flex size-10 items-center justify-center rounded-[10px] text-ink-2 hover:bg-sunken hover:text-ink" aria-label={data.unread ? `Notifications, ${data.unread} unread` : "Notifications"}>
        <Bell className="size-5" />
        {data.unread > 0 && <span className="absolute top-1.5 right-1.5 flex min-w-4.5 items-center justify-center rounded-full bg-beet px-1 text-[11px] leading-4.5 font-bold text-white">{data.unread > 9 ? "9+" : data.unread}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl bg-surface shadow-xl ring-1 ring-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold text-ink">Notifications</p>
            {data.unread > 0 && (
              <button type="button" onClick={readAll} className="text-sm font-bold text-pandan-text hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {data.items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">You're all caught up. Goal wins and reminders will show up here.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {data.items.map((n) => {
                const Icon = NOTIFICATION_ICONS[n.type] ?? Info;
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => openItem(n)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-sunken">
                      <Icon aria-hidden className={`mt-0.5 size-4.5 shrink-0 ${n.type === "achievement" ? "text-turmeric-text" : "text-muted"}`} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[15px] ${n.read ? "text-ink-2" : "font-bold text-ink"}`}>{n.title}</span>
                        {n.body && <span className="block text-sm text-muted">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                      </span>
                      {!n.read && <span aria-label="Unread" className="mt-2 size-2 shrink-0 rounded-full bg-beet" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-sm font-bold text-ink-2 hover:bg-sunken">
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

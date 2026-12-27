import { useNavigate } from "react-router";
import { Bell, Trash2, Info } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { del, patch, post } from "../lib/api.js";
import { emitNotificationsChanged } from "../lib/events.js";
import { timeAgo } from "../lib/dates.js";
import { PageHeader, Section, Skeleton, EmptyState } from "../components/ui/Section.jsx";
import { Button } from "../components/ui/Button.jsx";
import { NOTIFICATION_ICONS } from "../components/layout/NotificationBell.jsx";

export default function Notifications() {
  const list = useApi("/notifications?limit=100");
  const navigate = useNavigate();
  const refresh = () => {
    list.reload();
    emitNotificationsChanged();
  };

  const open = async (n) => {
    if (!n.read) await patch(`/notifications/${n.id}/read`).catch(() => {});
    refresh();
    if (n.link) navigate(n.link);
  };

  const items = list.data?.items ?? [];
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Goal wins and reminders from the last 60 days."
        action={
          items.length > 0 && (
            <>
              <Button variant="secondary" onClick={() => post("/notifications/read-all").then(refresh)} disabled={!list.data?.unread}>
                Mark all as read
              </Button>
              <Button variant="ghost" onClick={() => del("/notifications/read").then(refresh)}>
                Clear read
              </Button>
            </>
          )
        }
      />
      <Section title={list.data ? `${list.data.unread} unread` : "Inbox"}>
        {!list.data ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications">
            When you reach a goal or a reminder goes off, it will show up here.
          </EmptyState>
        ) : (
          <ul className="hairline">
            {items.map((n) => {
              const Icon = NOTIFICATION_ICONS[n.type] ?? Info;
              return (
                <li key={n.id} className="flex items-start gap-3 py-3.5">
                  <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${n.type === "achievement" ? "text-turmeric-text" : "text-muted"}`} />
                  <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                    <span className={`block ${n.read ? "text-ink-2" : "font-bold text-ink"}`}>
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.title}
                    </span>
                    {n.body && <span className="block text-sm text-muted">{n.body}</span>}
                    <span className="block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                  </button>
                  {!n.read && <span aria-hidden className="mt-2 size-2 rounded-full bg-beet" />}
                  <button type="button" onClick={() => del(`/notifications/${n.id}`).then(refresh)} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete notification: ${n.title}`}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}

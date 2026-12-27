import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Plus, Pencil, Trash2, Pause, Play, Target, AlarmClock, BellRing, Check } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { del, patch, post } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { formatDay, weekdayLetter } from "../lib/dates.js";
import { fmt } from "../lib/format.js";
import { GOAL_DOMAIN, GOAL_ICONS, DOMAIN } from "../lib/domains.js";
import { PageHeader, Section, Skeleton, EmptyState, ErrorNote } from "../components/ui/Section.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Bar } from "../components/ui/Meter.jsx";
import { WEEKDAYS } from "../components/ui/Choice.jsx";
import { ConfirmDialog } from "../components/ui/Modal.jsx";
import { GoalForm, ReminderForm, goalUnit, toDisplayTarget, REMINDER_TYPE_LABEL } from "../components/forms/GoalForms.jsx";

const PERIOD = { daily: "Today", weekly: "This week", once: "One-time goal" };

/** Last 7 days / 8 weeks: a filled dot when the goal was met, an empty ring when not. */
function History({ goal }) {
  if (!goal.history?.length) return null;
  const tone = DOMAIN[GOAL_DOMAIN[goal.metric]];
  return (
    <ol className="flex items-end gap-1.5" aria-label={`${goal.period === "daily" ? "Last 7 days" : "Last 8 weeks"}: met ${goal.history.filter((h) => h.met).length} of ${goal.history.length}`}>
      {goal.history.map((h) => (
        <li key={h.period} className="flex flex-col items-center gap-1" title={`${formatDay(h.period, { day: "numeric", month: "short" })}: ${fmt(h.value, 1)} ${goal.unit}${h.met ? " (met)" : ""}`}>
          <span className={`flex size-4 items-center justify-center rounded-full ${h.met ? tone.bg : "ring-2 ring-line-strong ring-inset"}`}>{h.met && <Check aria-hidden className="size-2.5 text-white dark:text-paper" strokeWidth={4} />}</span>
          <span className="text-[10px] leading-none text-muted" aria-hidden>
            {goal.period === "daily" ? weekdayLetter(h.period) : formatDay(h.period, { day: "numeric" })}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function Goals() {
  const { user, units, updateMe } = useAuth();
  const toast = useToast();
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const goals = useApi("/goals");
  const reminders = useApi("/reminders");
  const [goalForm, setGoalForm] = useState({ open: false, goal: null });
  const [reminderForm, setReminderForm] = useState({ open: false, reminder: null, preset: undefined });
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));

  // /goals?reminder=water opens a pre-filled reminder (links from the coach).
  useEffect(() => {
    const preset = params.get("reminder");
    if (preset) {
      setReminderForm({ open: true, reminder: null, preset });
      const next = new URLSearchParams(params);
      next.delete("reminder");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const run = async (fn, success) => {
    try {
      await fn();
      if (success) toast.success(success);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    await run(() => del(deleting.kind === "goal" ? `/goals/${deleting.item.id}` : `/reminders/${deleting.item.id}`), deleting.kind === "goal" ? "Goal deleted" : "Reminder deleted");
    setBusy(false);
    setDeleting(null);
  };

  const enableBrowserNotifications = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      await updateMe({ preferences: { notifications: { browser: true } } });
      toast.success("You'll get a system notification when a reminder is due.", { title: "Notifications on" });
    } else toast.info("You can still see reminders inside Hale. Allow notifications in your browser settings to change this.");
  };

  const active = goals.data?.filter((g) => g.active) ?? [];
  const paused = goals.data?.filter((g) => !g.active) ?? [];
  const browserOn = user.preferences?.notifications?.browser && permission === "granted";

  const goalRow = (g) => {
    const Icon = GOAL_ICONS[g.metric];
    const unit = goalUnit(g.metric, units, g.unit);
    const shown = (v) => fmt(toDisplayTarget(g.metric, v, units), g.metric === "sleep" || g.metric === "distance" || g.metric === "weight" ? 1 : 0);
    return (
      <li key={g.id} className={`grid gap-x-8 gap-y-3 py-5 md:grid-cols-[1fr_18rem] ${g.active ? "" : "opacity-70"}`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="flex min-w-0 items-center gap-2 font-bold text-ink">
              <Icon aria-hidden className={`size-4.5 shrink-0 ${DOMAIN[GOAL_DOMAIN[g.metric]].text}`} />
              {g.title || g.label}
            </p>
            <p className="num text-sm text-muted">
              {g.period === "once" ? (
                <>
                  Now {g.current != null ? `${shown(g.current)} ${unit}` : "–"}, target {shown(g.target)} {unit}
                </>
              ) : (
                <>
                  {g.direction === "atMost" ? (
                    <>
                      {PERIOD[g.period]}: <span className="font-bold text-ink">{shown(g.current)}</span> {unit} so far, limit {shown(g.target)} {unit}
                    </>
                  ) : (
                    <>
                      {PERIOD[g.period]}: <span className="font-bold text-ink">{shown(g.current)}</span> of {shown(g.target)} {unit}
                    </>
                  )}
                </>
              )}
            </p>
          </div>
          <div className="mt-2">
            <Bar value={g.direction === "atMost" ? Math.min(100, g.percent) : g.percent} domain={GOAL_DOMAIN[g.metric]} label={g.title || g.label} />
          </div>
          <p className="mt-1.5 text-sm text-muted">
            {g.direction === "atMost"
              ? g.status === "over"
                ? `Over by ${shown(g.current - g.target)} ${unit} today.`
                : `${shown(Math.max(0, g.target - g.current))} ${unit} left today.`
              : g.met
                ? g.period === "once"
                  ? "Target reached. Time for a new one?"
                  : `Done ${g.period === "daily" ? "today" : "this week"}.`
                : g.period === "once"
                  ? `${g.percent}% of the way there.`
                  : `${g.percent}% done.`}
            {g.streak > 1 && ` ${g.streak} ${g.period === "daily" ? "days" : "weeks"} in a row.`}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 md:justify-end">
          <History goal={g} />
          <div className="flex">
            <button type="button" onClick={() => run(() => patch(`/goals/${g.id}`, { active: !g.active }), g.active ? "Goal paused" : "Goal resumed")} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={g.active ? `Pause ${g.title || g.label}` : `Resume ${g.title || g.label}`}>
              {g.active ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
            <button type="button" onClick={() => setGoalForm({ open: true, goal: g })} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={`Edit ${g.title || g.label}`}>
              <Pencil className="size-4" />
            </button>
            <button type="button" onClick={() => setDeleting({ kind: "goal", item: g })} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${g.title || g.label}`}>
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div>
      <PageHeader
        title="Goals"
        description="Daily and weekly goals update as you log. Keep a streak going, and set reminders so you don't forget."
        action={
          <Button onClick={() => setGoalForm({ open: true, goal: null })}>
            <Plus aria-hidden className="size-4" /> New goal
          </Button>
        }
      />
      <ErrorNote error={goals.error} onRetry={goals.reload} />

      <Section title="Active goals">
        {!goals.data ? (
          <Skeleton className="h-48" />
        ) : active.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No active goals"
            action={
              <div className="flex flex-wrap gap-2">
                {goals.data.length === 0 && <Button onClick={() => run(() => post("/goals/starter"), "Starter goals added")}>Add suggested goals</Button>}
                <Button variant="secondary" onClick={() => setGoalForm({ open: true, goal: null })}>
                  Create your own
                </Button>
              </div>
            }
          >
            Goals turn your targets into something you can tick off: steps every day, three workouts a week, water, sleep or a target weight.
          </EmptyState>
        ) : (
          <ul className="hairline">{active.map(goalRow)}</ul>
        )}
      </Section>

      {paused.length > 0 && (
        <Section className="mt-12" title="Paused">
          <ul className="hairline">{paused.map(goalRow)}</ul>
        </Section>
      )}

      <Section
        className="mt-12"
        id="reminders"
        title="Reminders"
        description="Shown inside Hale while it's open, and as system notifications if you allow them."
        action={
          <Button variant="secondary" onClick={() => setReminderForm({ open: true, reminder: null, preset: undefined })}>
            <Plus aria-hidden className="size-4" /> New reminder
          </Button>
        }
      >
        {permission !== "unsupported" && !browserOn && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-water-soft px-4 py-3">
            <BellRing aria-hidden className="size-5 text-water-text" />
            <p className="flex-1 text-sm text-ink-2">{permission === "denied" ? "Notifications are blocked in this browser. You can allow them in the site settings." : "Get a system notification when a reminder is due, even in another tab."}</p>
            {permission !== "denied" && (
              <Button size="sm" variant="secondary" onClick={enableBrowserNotifications}>
                Allow notifications
              </Button>
            )}
          </div>
        )}
        {!reminders.data ? (
          <Skeleton className="h-32" />
        ) : reminders.data.length === 0 ? (
          <EmptyState icon={AlarmClock} title="No reminders yet">
            Try a water reminder mid-morning or a wind-down reminder before bed.
          </EmptyState>
        ) : (
          <ul className="hairline">
            {reminders.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                <p className="num w-16 text-xl font-bold text-ink">{r.time}</p>
                <div className="min-w-0 flex-1">
                  <p className={`font-bold ${r.enabled ? "text-ink" : "text-muted"}`}>{r.title}</p>
                  <p className="text-sm text-muted">
                    {REMINDER_TYPE_LABEL[r.type]},{" "}
                    {r.days.length === 7 ? "every day" : r.days.length === 5 && !r.days.includes(0) && !r.days.includes(6) ? "weekdays" : WEEKDAYS.filter((d) => r.days.includes(d.value)).map((d) => d.label).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={r.enabled}
                  aria-label={`${r.title} reminder`}
                  onClick={() => run(() => patch(`/reminders/${r.id}`, { enabled: !r.enabled }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${r.enabled ? "bg-pandan" : "bg-line-strong"}`}
                >
                  <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${r.enabled ? "translate-x-[22px]" : "translate-x-0.5"}`} />
                </button>
                <div className="flex">
                  <button type="button" onClick={() => setReminderForm({ open: true, reminder: r })} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={`Edit ${r.title}`}>
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" onClick={() => setDeleting({ kind: "reminder", item: r })} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${r.title}`}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <GoalForm open={goalForm.open} goal={goalForm.goal} meta={meta} onClose={() => setGoalForm({ open: false, goal: null })} />
      <ReminderForm open={reminderForm.open} reminder={reminderForm.reminder} presetType={reminderForm.preset} onClose={() => setReminderForm({ open: false, reminder: null })} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        busy={busy}
        title={deleting?.kind === "goal" ? "Delete this goal?" : "Delete this reminder?"}
        message={deleting ? `"${deleting.item.title || deleting.item.label}" will be deleted. Your logged data stays.` : ""}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Plus, Pencil, Trash2, Dumbbell, HeartPulse } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { del } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { addDays, formatDay, isValidDay, relativeDay, todayLocal } from "../lib/dates.js";
import { capitalize, fmt, fmtMinutes } from "../lib/format.js";
import { fmtDistance, toDisplayDistance, distanceUnit } from "../lib/units.js";
import { ACTIVITY_ICONS } from "../lib/domains.js";
import { PageHeader, Section, Stat, EmptyState, ErrorNote, Skeleton } from "../components/ui/Section.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Select } from "../components/ui/Field.jsx";
import { ConfirmDialog } from "../components/ui/Modal.jsx";
import { TimeChart } from "../components/charts/TimeChart.jsx";
import { RankedBars } from "../components/charts/RankedBars.jsx";
import { WorkoutForm } from "../components/forms/WorkoutForm.jsx";

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

export default function Fitness() {
  const { units } = useAuth();
  const toast = useToast();
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [range, setRange] = useState(30);
  const [type, setType] = useState("");

  const today = todayLocal();
  const from = addDays(today, -(range - 1));
  const summary = useApi(`/stats/summary?day=${today}`);
  const trends = useApi(`/stats/trends?from=${addDays(today, -13)}&to=${today}`);
  const breakdown = useApi(`/stats/workouts?from=${from}&to=${today}`);
  const list = useApi(`/workouts?from=${from}&to=${today}${type ? `&type=${type}` : ""}`);

  // /fitness?new=1 (or ?new=strength) opens the form straight away.
  useEffect(() => {
    if (params.get("new")) {
      setEditing(null);
      setFormOpen(true);
    }
  }, [params]);

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    if (params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("new");
      next.delete("day");
      setParams(next, { replace: true });
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await del(`/workouts/${deleting.id}`);
      toast.success("Workout deleted");
      emitDataChanged();
      setDeleting(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const labelOf = (key) => meta?.activities.find((a) => a.key === key)?.label ?? key;
  const byDay = useMemo(() => {
    const groups = new Map();
    for (const w of list.data ?? []) {
      if (!groups.has(w.day)) groups.set(w.day, []);
      groups.get(w.day).push(w);
    }
    return [...groups.entries()];
  }, [list.data]);

  const week = summary.data?.week;
  const newType = params.get("new") && params.get("new") !== "1" ? params.get("new") : undefined;
  const newDay = isValidDay(params.get("day")) ? params.get("day") : undefined;

  return (
    <div>
      <PageHeader
        title="Fitness"
        description="Log any activity. Calories are estimated from your weight, the activity and how hard you worked."
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus aria-hidden className="size-4" /> Log workout
          </Button>
        }
      />

      <Section title="This week" description={week ? `${formatDay(week.from, { day: "numeric", month: "short" })} to ${formatDay(week.to, { day: "numeric", month: "short" })}` : undefined}>
        {week ? (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Stat label="Workouts" value={fmt(week.workouts)} />
            <Stat label="Active time" value={fmtMinutes(week.activeMinutes)} />
            <Stat label="Distance" value={fmt(toDisplayDistance(week.distanceKm, units), 1)} unit={distanceUnit(units)} />
            <Stat label="Calories burned" value={fmt(week.caloriesBurned)} unit="kcal" />
          </div>
        ) : (
          <Skeleton className="h-20" />
        )}
      </Section>

      <div className="mt-12 grid gap-x-10 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Active minutes" description="Last 14 days">
          {trends.data ? (
            <TimeChart title="" rows={trends.data.rows} series={[{ key: "activeMinutes", label: "Active minutes", colorVar: "--c-beet", type: "bar", unit: "min" }]} height={230} loading={trends.loading} />
          ) : (
            <Skeleton className="h-56" />
          )}
        </Section>
        <Section title="By activity" description={`Minutes in the last ${range} days`}>
          {breakdown.data ? (
            breakdown.data.types.length ? (
              <RankedBars
                label="Minutes per activity"
                unit="min"
                items={breakdown.data.types.map((t) => ({ key: t.type, label: labelOf(t.type), value: t.minutes, icon: ACTIVITY_ICONS[t.type] }))}
              />
            ) : (
              <p className="text-muted">No workouts in this period yet.</p>
            )
          ) : (
            <Skeleton className="h-40" />
          )}
        </Section>
      </div>

      <Section
        className="mt-12"
        title="History"
        action={
          <>
            <div className="w-40">
              <Select aria-label="Time range" value={range} onChange={(e) => setRange(Number(e.target.value))} className="py-1.5">
                {RANGES.map((r) => (
                  <option key={r.value} value={r.value}>
                    Last {r.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-48">
              <Select aria-label="Activity" value={type} onChange={(e) => setType(e.target.value)} className="py-1.5">
                <option value="">All activities</option>
                {(meta?.activities ?? []).map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </div>
          </>
        }
      >
        <ErrorNote error={list.error} onRetry={list.reload} />
        {!list.data ? (
          <Skeleton className="h-48" />
        ) : byDay.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title={type ? `No ${labelOf(type).toLowerCase()} in this period` : "No workouts yet"}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Log your first workout
              </Button>
            }
          >
            Walking to the shops counts. Log anything that gets you moving.
          </EmptyState>
        ) : (
          <div className={`flex flex-col gap-6 transition-opacity ${list.loading ? "opacity-60" : ""}`}>
            {byDay.map(([day, items]) => (
              <div key={day}>
                <h3 className="mb-1 text-sm font-bold text-muted" style={{ fontFamily: "var(--font-sans)", fontStretch: "100%" }}>
                  {relativeDay(day)}
                </h3>
                <ul className="hairline border-t-2 border-rule">
                  {items.map((w) => {
                    const Icon = ACTIVITY_ICONS[w.type];
                    return (
                      <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-beet-soft">
                          <Icon aria-hidden className="size-5 text-beet-text" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-ink">{w.title || labelOf(w.type)}</p>
                          <p className="text-sm text-muted">
                            {w.title ? `${labelOf(w.type)}, ` : ""}
                            {capitalize(w.intensity)} intensity
                            {w.exercises?.length ? `, ${w.exercises.length} exercises` : ""}
                            {w.avgHeartRate ? (
                              <>
                                , <HeartPulse aria-label="Average heart rate" className="inline size-3.5 align-[-2px]" /> {w.avgHeartRate} bpm
                              </>
                            ) : null}
                          </p>
                          {w.notes && <p className="mt-0.5 text-sm text-ink-2">{w.notes}</p>}
                        </div>
                        <dl className="num flex gap-5 text-right text-sm">
                          <div>
                            <dt className="sr-only">Duration</dt>
                            <dd className="font-bold text-ink">{fmtMinutes(w.durationMin)}</dd>
                          </div>
                          {w.distanceKm != null && (
                            <div>
                              <dt className="sr-only">Distance</dt>
                              <dd className="font-bold text-ink">{fmtDistance(w.distanceKm, units)}</dd>
                            </div>
                          )}
                          <div>
                            <dt className="sr-only">Calories</dt>
                            <dd className="font-bold text-ink">
                              {fmt(w.calories)} kcal
                              {w.caloriesEstimated && <span className="block text-xs font-normal text-muted">estimated</span>}
                            </dd>
                          </div>
                        </dl>
                        <div className="flex">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(w);
                              setFormOpen(true);
                            }}
                            className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink"
                            aria-label={`Edit ${w.title || labelOf(w.type)}`}
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button type="button" onClick={() => setDeleting(w)} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${w.title || labelOf(w.type)}`}>
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>

      <WorkoutForm open={formOpen} onClose={closeForm} meta={meta} workout={editing} defaultType={newType} defaultDay={newDay} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        busy={busy}
        title="Delete this workout?"
        message={deleting ? `${deleting.title || labelOf(deleting.type)} on ${formatDay(deleting.day)} will be removed from your history and charts.` : ""}
        confirmLabel="Delete workout"
      />
    </div>
  );
}

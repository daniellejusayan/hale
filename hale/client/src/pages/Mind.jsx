import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Pencil, Trash2, NotebookPen, LifeBuoy } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { del } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { addDays, formatDay, relativeDay, toDay, todayLocal } from "../lib/dates.js";
import { capitalize, fmt, fmtHours } from "../lib/format.js";
import { PageHeader, Section, Skeleton, EmptyState, Stat } from "../components/ui/Section.jsx";
import { Modal, ConfirmDialog } from "../components/ui/Modal.jsx";
import { MoodFace, MOOD_LABELS } from "../components/ui/MoodFace.jsx";
import { TimeChart } from "../components/charts/TimeChart.jsx";
import { CheckInForm, STRESS, ENERGY } from "../components/forms/CheckInForm.jsx";
import { BreathingExercise } from "../components/BreathingExercise.jsx";

export default function Mind() {
  const { user } = useAuth();
  const toast = useToast();
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const checkInRef = useRef(null);
  const breatheRef = useRef(null);

  const today = todayLocal();
  const from30 = addDays(today, -29);
  const trends = useApi(`/stats/trends?from=${from30}&to=${today}`);
  const journal = useApi(`/mind/mood?from=${from30}&to=${today}&limit=100`);

  // /mind?checkin=1 or ?breathe=1 jumps straight to that tool.
  useEffect(() => {
    const target = params.get("checkin") ? checkInRef : params.get("breathe") ? breatheRef : null;
    if (!target) return;
    target.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const next = new URLSearchParams(params);
    next.delete("checkin");
    next.delete("breathe");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await del(`/mind/mood/${deleting.id}`);
      toast.success("Check-in deleted");
      emitDataChanged();
      setDeleting(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const rows = trends.data?.rows ?? [];
  const a = trends.data?.averages;
  const mindfulTotal = rows.reduce((s, r) => s + (r.mindfulMinutes || 0), 0);

  return (
    <div>
      <PageHeader title="Mind" description="Check in with how you feel, take a breathing break, and keep a private journal." />

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1.25fr_1fr]">
        <div ref={checkInRef} className="scroll-mt-24">
          <Section title="Check in" description={formatDay(today)} panel>
            <CheckInForm tags={meta?.moodTags} autoFocus={Boolean(params.get("checkin"))} />
          </Section>
        </div>
        <div className="flex flex-col gap-12">
          <Section title="Last 30 days">
            {a ? (
              <div className="grid grid-cols-2 gap-6">
                <Stat label="Average mood" value={a.mood != null ? MOOD_LABELS[Math.round(a.mood)] : "–"} hint={a.mood != null ? `${fmt(a.mood, 1)} out of 5` : "No check-ins yet"} />
                <Stat label="Average stress" value={a.stress != null ? fmt(a.stress, 1) : "–"} unit={a.stress != null ? "/ 5" : undefined} />
                <Stat label="Average sleep" value={a.sleepHours != null ? fmtHours(a.sleepHours) : "–"} />
                <Stat label="Mindful minutes" value={fmt(mindfulTotal)} />
              </div>
            ) : (
              <Skeleton className="h-40" />
            )}
          </Section>
        </div>
      </div>

      <div ref={breatheRef} className="mt-12 scroll-mt-24">
        <Section title="Breathing exercise" description="Slow breathing calms your nervous system within a few minutes.">
          <BreathingExercise />
        </Section>
      </div>

      <div className="mt-12 grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <Section title="Mood and stress" description="Daily averages, 1 to 5.">
          {trends.data ? (
            <TimeChart
              title=""
              rows={rows}
              series={[
                { key: "mood", label: "Mood", colorVar: "--c-pea", type: "line", digits: 1, spanGaps: true, points: true },
                { key: "stress", label: "Stress", colorVar: "--c-beet", type: "line", digits: 1, spanGaps: true, points: true },
              ]}
              yMin={1}
              yMax={5}
              yStep={1}
              height={240}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </Section>
        <Section title="Sleep" description="Hours per night, last 30 days.">
          {trends.data ? (
            <TimeChart
              title=""
              rows={rows}
              series={[{ key: "sleepHours", label: "Sleep", colorVar: "--c-pea", type: "bar", unit: "h", digits: 1 }]}
              reference={[{ value: user.targets?.sleep ?? 8, label: `Target ${user.targets?.sleep ?? 8} h` }]}
              height={240}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </Section>
      </div>

      <Section className="mt-12" title="Journal" description="Your check-ins from the last 30 days. Only you can see these.">
        {!journal.data ? (
          <Skeleton className="h-40" />
        ) : journal.data.length === 0 ? (
          <EmptyState icon={NotebookPen} title="No check-ins yet">
            Your first check-in will appear here. Over time you'll see what lifts your mood and what drains it.
          </EmptyState>
        ) : (
          <ul className="hairline">
            {journal.data.map((m) => (
              <li key={m.id} className="flex gap-4 py-4">
                <MoodFace mood={m.mood} className="size-10 shrink-0 text-pea" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">
                    {MOOD_LABELS[m.mood]}
                    <span className="ml-2 font-normal text-muted">
                      {relativeDay(m.day)}
                      {/* show the time only when the check-in was made on that day */}
                      {toDay(new Date(m.createdAt)) === m.day && `, ${new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                    </span>
                  </p>
                  <p className="text-sm text-muted">
                    {[m.stress && `Stress: ${STRESS[m.stress - 1].label.toLowerCase()}`, m.energy && `Energy: ${ENERGY[m.energy - 1].label.toLowerCase()}`, m.tags?.length && m.tags.map(capitalize).join(", ")].filter(Boolean).join(". ")}
                  </p>
                  {m.note && <p className="mt-1.5 whitespace-pre-line text-ink-2">{m.note}</p>}
                  {m.gratitude?.length > 0 && <p className="mt-1.5 text-sm text-ink-2">Grateful for: {m.gratitude.join(", ")}</p>}
                </div>
                <div className="flex shrink-0 items-start">
                  <button type="button" onClick={() => setEditing(m)} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={`Edit check-in from ${relativeDay(m.day)}`}>
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" onClick={() => setDeleting(m)} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete check-in from ${relativeDay(m.day)}`}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <aside className="mt-12 flex gap-4 rounded-2xl bg-pea-soft p-5 sm:p-6" aria-label="Support">
        <LifeBuoy aria-hidden className="mt-0.5 size-6 shrink-0 text-pea-text" />
        <div className="text-ink-2">
          <p className="font-bold text-ink">If things feel heavy</p>
          <p className="mt-1">
            Hale is a self-care tool, not a replacement for professional support. If you've felt low for a while, talking to someone you trust or a mental health professional can really help. If you're in danger or thinking about harming yourself, call your local emergency number now, or find a free, confidential helpline in your country at{" "}
            <a href="https://findahelpline.com" target="_blank" rel="noreferrer" className="font-bold text-pea-text underline underline-offset-2">
              findahelpline.com
            </a>
            .
          </p>
        </div>
      </aside>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit check-in" size="lg">
        {editing && <CheckInForm tags={meta?.moodTags} entry={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={confirmDelete} busy={busy} title="Delete this check-in?" message="The mood, notes and gratitude in this check-in will be deleted for good." />
    </div>
  );
}

import { useEffect, useState } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "./ui/Button.jsx";
import { Segmented } from "./ui/Choice.jsx";
import { post } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { todayLocal } from "../lib/dates.js";
import { useToast } from "../context/ToastContext.jsx";

// Each phase: what to do, for how many seconds, and how big the circle is.
export const TECHNIQUES = {
  box: { label: "Box 4-4-4-4", text: "Used by athletes to settle nerves.", phases: [["Breathe in", 4, 1], ["Hold", 4, 1], ["Breathe out", 4, 0], ["Hold", 4, 0]] },
  478: { label: "4-7-8", text: "A long exhale that helps you wind down.", phases: [["Breathe in", 4, 1], ["Hold", 7, 1], ["Breathe out", 8, 0]] },
  coherent: { label: "Even 5-5", text: "Slow, steady breathing for focus.", phases: [["Breathe in", 5, 1], ["Breathe out", 5, 0]] },
};
const LENGTHS = [
  { value: "60", label: "1 min" },
  { value: "180", label: "3 min" },
  { value: "300", label: "5 min" },
];

/** Guided breathing: a circle grows as you breathe in and shrinks as you breathe out. */
export function BreathingExercise() {
  const toast = useToast();
  const [technique, setTechnique] = useState("box");
  const [length, setLength] = useState("180");
  const [running, setRunning] = useState(false);
  // One state object, updated by a pure function each second (safe in StrictMode).
  const [tick, setTick] = useState({ phase: 0, left: 0, elapsed: 0 });

  const t = TECHNIQUES[technique];
  const [label, seconds, full] = t.phases[tick.phase];

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => {
      setTick((s) => {
        const elapsed = s.elapsed + 1;
        if (s.left > 1) return { ...s, left: s.left - 1, elapsed };
        const next = (s.phase + 1) % t.phases.length;
        return { phase: next, left: t.phases[next][1], elapsed };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, t]);

  const save = async (secs) => {
    if (secs < 30) return;
    const minutes = Math.max(1, Math.round(secs / 60));
    try {
      await post("/mind/mindful", { day: todayLocal(), technique, durationSec: secs });
      toast.success(`${minutes} mindful minute${minutes === 1 ? "" : "s"} added to today.`, { title: "Nicely done" });
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    if (running && tick.elapsed >= Number(length)) {
      setRunning(false);
      save(tick.elapsed);
    }
  }, [tick.elapsed, running, length]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    setTick({ phase: 0, left: t.phases[0][1], elapsed: 0 });
    setRunning(true);
  };
  const stop = () => {
    setRunning(false);
    save(tick.elapsed);
  };

  const total = Number(length);
  const scale = running ? (full ? 1 : 0.55) : 0.7;
  const remaining = Math.max(0, total - tick.elapsed);

  return (
    <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-5">
        <Segmented label="Technique" value={technique} onChange={(v) => !running && setTechnique(v)} options={["box", "478", "coherent"].map((value) => ({ value, label: TECHNIQUES[value].label }))} size="sm" />
        <p className="-mt-3 text-sm text-muted">{t.text} If you feel dizzy or light-headed, stop and breathe normally.</p>
        <Segmented label="Length" value={length} onChange={(v) => !running && setLength(v)} options={LENGTHS} size="sm" />
        {running ? (
          <Button variant="secondary" onClick={stop} className="self-start">
            <Square aria-hidden className="size-4" /> Stop
          </Button>
        ) : (
          <Button onClick={start} className="self-start">
            <Play aria-hidden className="size-4" /> Start breathing
          </Button>
        )}
      </div>

      <div className="flex flex-col items-center">
        <div className="relative flex size-60 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-pea/30" aria-hidden />
          <div
            aria-hidden
            className="breath-orb absolute inset-3 rounded-full bg-pea-soft ring-2 ring-pea/50"
            style={{ transform: `scale(${scale})`, transitionDuration: running ? `${seconds}s` : "600ms" }}
          />
          <div className="relative text-center" aria-live="polite">
            <p className="display text-2xl font-bold text-ink">{running ? label : "Ready"}</p>
            {running && <p className="text-3xl font-bold text-pea-text">{tick.left}</p>}
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">
          {running ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} left` : "Sit comfortably and breathe gently through your nose."}
        </p>
      </div>
    </div>
  );
}

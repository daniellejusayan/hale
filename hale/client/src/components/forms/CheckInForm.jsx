import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { LifeBuoy, X } from "lucide-react";
import { Button, buttonClass } from "../ui/Button.jsx";
import { Field, Input, Textarea } from "../ui/Field.jsx";
import { ChipGroup, Segmented } from "../ui/Choice.jsx";
import { MoodFace, MOOD_LABELS } from "../ui/MoodFace.jsx";
import { patch, post } from "../../lib/api.js";
import { emitDataChanged } from "../../lib/events.js";
import { todayLocal } from "../../lib/dates.js";
import { capitalize } from "../../lib/format.js";
import { useToast } from "../../context/ToastContext.jsx";
import { mentionsCrisis, HELPLINE_URL } from "../../lib/safety.js";

/**
 * Shown right after a check-in when the journal mentions suicide or self-harm ("crisis"),
 * or the mood is "Awful" ("low"). The check is done in the browser only.
 */
export function SupportCard({ level, onClose }) {
  const crisis = level === "crisis";
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [level]);
  return (
    <div ref={ref} role={crisis ? "alert" : "status"} className="flex gap-3 rounded-2xl border border-pea/40 bg-pea-soft p-4 text-ink">
      <LifeBuoy aria-hidden className="mt-0.5 size-5 shrink-0 text-pea-text" />
      <div className="flex flex-1 flex-col gap-2 text-[15px]">
        <p className="font-bold">{crisis ? "It sounds like you're going through a lot right now." : "Sorry today is hard."}</p>
        {crisis ? (
          <>
            <p>You don't have to handle this alone. If you might act on these thoughts or you're in danger, call your local emergency number now. To talk to someone today, find a free, confidential helpline in your country, by phone, text or chat.</p>
            <a href={HELPLINE_URL} target="_blank" rel="noreferrer" className={buttonClass("primary", "md", "self-start")}>
              Find a helpline in your country
            </a>
          </>
        ) : (
          <p>
            A few things that can help a little: a{" "}
            <Link to="/mind?breathe=1" className="font-bold text-pea-text underline underline-offset-2">
              3-minute breathing exercise
            </Link>
            , a short walk outside, or a message to someone you trust. If you've felt this way for two weeks or more, a doctor or counsellor can really help. If you ever think about harming yourself, find a helpline at{" "}
            <a href={HELPLINE_URL} target="_blank" rel="noreferrer" className="font-bold text-pea-text underline underline-offset-2">
              findahelpline.com
            </a>
            .
          </p>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className="self-start rounded-lg p-1 text-muted hover:bg-surface hover:text-ink">
        <X className="size-4" />
      </button>
    </div>
  );
}

export const STRESS = [
  { value: "1", label: "Calm" },
  { value: "2", label: "A little" },
  { value: "3", label: "Some" },
  { value: "4", label: "High" },
  { value: "5", label: "Very high" },
];
export const ENERGY = [
  { value: "1", label: "Drained" },
  { value: "2", label: "Low" },
  { value: "3", label: "Okay" },
  { value: "4", label: "Good" },
  { value: "5", label: "Full" },
];

const empty = () => ({ mood: null, stress: "", energy: "", tags: [], note: "", gratitude: ["", "", ""] });

/** Mood check-in with an optional private journal note. Also used to edit an entry. */
export function CheckInForm({ tags = [], entry, onDone, autoFocus = false }) {
  const toast = useToast();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [support, setSupport] = useState(null);

  useEffect(() => {
    if (entry) {
      setForm({
        mood: entry.mood,
        stress: entry.stress ? String(entry.stress) : "",
        energy: entry.energy ? String(entry.energy) : "",
        tags: entry.tags ?? [],
        note: entry.note ?? "",
        gratitude: [...(entry.gratitude ?? []), "", "", ""].slice(0, 3),
      });
    } else setForm(empty());
  }, [entry]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.mood) return toast.error("Pick the face that matches your mood first.");
    const body = {
      mood: form.mood,
      stress: form.stress ? Number(form.stress) : null,
      energy: form.energy ? Number(form.energy) : null,
      tags: form.tags,
      note: form.note.trim(),
      gratitude: form.gratitude.map((g) => g.trim()).filter(Boolean),
    };
    setBusy(true);
    try {
      if (entry) await patch(`/mind/mood/${entry.id}`, body);
      else {
        for (const k of ["stress", "energy"]) if (body[k] === null) delete body[k];
        await post("/mind/mood", { day: todayLocal(), ...body });
      }
      const level = mentionsCrisis(body.note) || body.gratitude.some(mentionsCrisis) ? "crisis" : body.mood === 1 ? "low" : null;
      // On a hard day the support card does the talking; the toast stays plain.
      if (level) toast.success(entry ? "Check-in updated" : "Check-in saved");
      else toast.success(entry ? "Check-in updated" : `Feeling ${MOOD_LABELS[form.mood].toLowerCase()}. Thanks for checking in.`, { title: entry ? undefined : "Check-in saved" });
      emitDataChanged();
      setSupport(level);
      if (!entry) setForm(empty());
      // When editing in a dialog, keep it open so the support message can be read.
      if (!level) onDone?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">How are you feeling?</legend>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((m, i) => {
            const on = form.mood === m;
            return (
              <label key={m} className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-1 py-3 text-sm font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${on ? "border-pea bg-pea-soft text-pea-text" : "border-line-strong text-ink-2 hover:border-ink/40"}`}>
                <input type="radio" name="mood" className="sr-only" checked={on} onChange={() => setForm({ ...form, mood: m })} autoFocus={autoFocus && i === 2} />
                <MoodFace mood={m} className="size-9" title="" />
                {MOOD_LABELS[m]}
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-col gap-5">
        <Segmented label="Stress" value={form.stress} onChange={(v) => setForm({ ...form, stress: v })} options={STRESS} size="sm" />
        <Segmented label="Energy" value={form.energy} onChange={(v) => setForm({ ...form, energy: v })} options={ENERGY} size="sm" />
      </div>
      <ChipGroup label="What's on your mind?" values={form.tags} onChange={(v) => setForm({ ...form, tags: v })} options={tags.map((t) => ({ value: t, label: capitalize(t) }))} />
      <Field label="Journal" optional hint="Private to you.">
        {(p) => <Textarea {...p} maxLength={2000} rows={3} placeholder="What happened today? How did it feel?" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold text-ink">
          Three good things <span className="font-normal text-muted">(optional)</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {form.gratitude.map((g, i) => (
            <Input key={i} aria-label={`Good thing ${i + 1}`} maxLength={140} placeholder={["A sunny walk", "Lunch with a friend", "Finished a task"][i]} value={g} onChange={(e) => setForm({ ...form, gratitude: form.gratitude.map((x, j) => (j === i ? e.target.value : x)) })} />
          ))}
        </div>
      </fieldset>
      <Button type="submit" size="lg" loading={busy} className="self-start">
        {entry ? "Save changes" : "Save check-in"}
      </Button>
      {/* Right under the button the person just pressed, so it can't be missed. */}
      {support && <SupportCard level={support} onClose={() => (setSupport(null), entry && onDone?.())} />}
    </form>
  );
}

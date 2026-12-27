import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { Field, Input, NumberInput, Textarea } from "../ui/Field.jsx";
import { Segmented } from "../ui/Choice.jsx";
import { ACTIVITY_ICONS } from "../../lib/domains.js";
import { post, patch } from "../../lib/api.js";
import { emitDataChanged } from "../../lib/events.js";
import { todayLocal } from "../../lib/dates.js";
import { fmt, round } from "../../lib/format.js";
import { distanceUnit, fromDisplayDistance, fromDisplayWeight, toDisplayDistance, toDisplayWeight, weightUnit } from "../../lib/units.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const INTENSITY = [
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "vigorous", label: "Vigorous" },
];
const INTENSITY_HINT = {
  light: "Easy pace, you could sing.",
  moderate: "Breathing harder, you can still talk.",
  vigorous: "Hard work, only a few words at a time.",
};

const blank = (day, type = "running") => ({ day, type, title: "", durationMin: "30", intensity: "moderate", distance: "", calories: "", manualCalories: false, avgHeartRate: "", notes: "", exercises: [] });

/** Create or edit a workout. Calories are estimated live; the user can type their own. */
export function WorkoutForm({ open, onClose, meta, workout, defaultDay, defaultType }) {
  const { user, units } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(blank(todayLocal()));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const editing = Boolean(workout);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (workout) {
      setForm({
        day: workout.day,
        type: workout.type,
        title: workout.title ?? "",
        durationMin: String(workout.durationMin),
        intensity: workout.intensity,
        distance: workout.distanceKm != null ? String(toDisplayDistance(workout.distanceKm, units)) : "",
        calories: String(workout.calories),
        manualCalories: !workout.caloriesEstimated,
        avgHeartRate: workout.avgHeartRate ? String(workout.avgHeartRate) : "",
        notes: workout.notes ?? "",
        exercises: (workout.exercises ?? []).map((e) => ({ ...e, weight: e.weightKg != null ? String(toDisplayWeight(e.weightKg, units)) : "" })),
      });
    } else setForm(blank(defaultDay || todayLocal(), defaultType && meta?.activities.some((a) => a.key === defaultType) ? defaultType : "running"));
  }, [open, workout, defaultDay, defaultType, units, meta]);

  const activity = meta?.activities.find((a) => a.key === form.type);
  const estimate = useMemo(() => {
    const minutes = Number(form.durationMin);
    if (!activity || !minutes) return null;
    return round(activity.met[form.intensity] * (user.profile?.weightKg || 70) * (minutes / 60));
  }, [activity, form.durationMin, form.intensity, user.profile?.weightKg]);

  const set = (patchValues) => setForm((f) => ({ ...f, ...patchValues }));
  const setExercise = (i, values) => set({ exercises: form.exercises.map((e, j) => (j === i ? { ...e, ...values } : e)) });

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      day: form.day,
      type: form.type,
      title: form.title.trim(),
      durationMin: Number(form.durationMin),
      intensity: form.intensity,
      distanceKm: activity?.distance && form.distance !== "" ? fromDisplayDistance(form.distance, units) : null,
      calories: form.manualCalories && form.calories !== "" ? Number(form.calories) : null,
      avgHeartRate: form.avgHeartRate !== "" ? Number(form.avgHeartRate) : null,
      notes: form.notes.trim(),
      exercises:
        form.type === "strength"
          ? form.exercises.filter((x) => x.name?.trim()).map((x) => ({
              name: x.name.trim(),
              ...(x.sets !== "" && x.sets != null && { sets: Number(x.sets) }),
              ...(x.reps !== "" && x.reps != null && { reps: Number(x.reps) }),
              ...(x.weight !== "" && x.weight != null && { weightKg: fromDisplayWeight(x.weight, units) }),
            }))
          : [],
    };
    if (!editing) {
      // New workouts: leave out empty optional fields instead of sending null.
      for (const k of ["distanceKm", "calories", "avgHeartRate"]) if (body[k] === null) delete body[k];
    }
    setBusy(true);
    setErrors({});
    try {
      if (editing) await patch(`/workouts/${workout.id}`, body);
      else await post("/workouts", body);
      toast.success(`${activity?.label ?? "Workout"}, ${form.durationMin} min`, { title: editing ? "Workout updated" : "Workout logged" });
      emitDataChanged();
      onClose();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? "Edit workout" : "Log a workout"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="workout-form" loading={busy}>
            {editing ? "Save changes" : "Log workout"}
          </Button>
        </>
      }
    >
      <form id="workout-form" onSubmit={submit} className="flex flex-col gap-6">
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-ink">Activity</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {(meta?.activities ?? []).map((a) => {
              const Icon = ACTIVITY_ICONS[a.key];
              const on = form.type === a.key;
              return (
                <label key={a.key} className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-sm font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${on ? "border-beet bg-beet-soft text-beet-text" : "border-line-strong text-ink-2 hover:border-ink/40"}`}>
                  <input type="radio" name="activity" className="sr-only" checked={on} onChange={() => set({ type: a.key })} />
                  <Icon aria-hidden className="size-5" />
                  {a.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Date" error={errors.day}>
            {(p) => <Input {...p} type="date" required max={todayLocal()} value={form.day} onChange={(e) => set({ day: e.target.value })} />}
          </Field>
          <Field label="Duration" error={errors.durationMin}>
            {(p) => <NumberInput {...p} required min={1} max={1440} step={1} suffix="min" value={form.durationMin} onChange={(v) => set({ durationMin: v })} />}
          </Field>
          {activity?.distance && (
            <Field label="Distance" optional error={errors.distanceKm}>
              {(p) => <NumberInput {...p} min={0} step={0.01} suffix={distanceUnit(units)} value={form.distance} onChange={(v) => set({ distance: v })} />}
            </Field>
          )}
        </div>

        <div>
          <Segmented label="Intensity" value={form.intensity} onChange={(v) => set({ intensity: v })} options={INTENSITY} />
          <p className="mt-1.5 text-sm text-muted">{INTENSITY_HINT[form.intensity]}</p>
        </div>

        <div className="rounded-xl bg-sunken p-4">
          {form.manualCalories ? (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Calories burned" error={errors.calories} className="w-44">
                {(p) => <NumberInput {...p} min={0} max={20000} step={1} suffix="kcal" value={form.calories} onChange={(v) => set({ calories: v })} />}
              </Field>
              <Button variant="ghost" size="sm" className="mb-1" onClick={() => set({ manualCalories: false, calories: "" })}>
                Use the estimate ({fmt(estimate)} kcal)
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted">Estimated calories burned</p>
                <p className="text-2xl font-bold text-ink">{estimate != null ? `${fmt(estimate)} kcal` : "–"}</p>
                <p className="text-sm text-muted">Based on the activity, how hard and how long you went, and your weight ({fmt(user.profile?.weightKg || 70, 1)} kg).</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => set({ manualCalories: true, calories: estimate != null ? String(estimate) : "" })}>
                Enter my own number
              </Button>
            </div>
          )}
        </div>

        {form.type === "strength" && (
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-ink">Exercises</legend>
            <div className="flex flex-col gap-2">
              {form.exercises.map((x, i) => (
                <div key={i} className="grid grid-cols-[1fr_4.5rem_4.5rem_6rem_auto] items-center gap-2">
                  <Input aria-label={`Exercise ${i + 1} name`} placeholder="Squats" value={x.name ?? ""} onChange={(e) => setExercise(i, { name: e.target.value })} />
                  <Input aria-label="Sets" type="number" min={0} placeholder="Sets" value={x.sets ?? ""} onChange={(e) => setExercise(i, { sets: e.target.value })} />
                  <Input aria-label="Reps" type="number" min={0} placeholder="Reps" value={x.reps ?? ""} onChange={(e) => setExercise(i, { reps: e.target.value })} />
                  <Input aria-label={`Weight in ${weightUnit(units)}`} type="number" min={0} step="any" placeholder={weightUnit(units)} value={x.weight ?? ""} onChange={(e) => setExercise(i, { weight: e.target.value })} />
                  <button type="button" onClick={() => set({ exercises: form.exercises.filter((_, j) => j !== i) })} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-danger" aria-label={`Remove exercise ${i + 1}`}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              <Button variant="ghost" size="sm" className="self-start" onClick={() => set({ exercises: [...form.exercises, { name: "", sets: "3", reps: "10", weight: "" }] })}>
                <Plus aria-hidden className="size-4" /> Add exercise
              </Button>
            </div>
          </fieldset>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" optional error={errors.title}>
            {(p) => <Input {...p} maxLength={80} placeholder="Morning run" value={form.title} onChange={(e) => set({ title: e.target.value })} />}
          </Field>
          <Field label="Average heart rate" optional error={errors.avgHeartRate}>
            {(p) => <NumberInput {...p} min={30} max={230} step={1} suffix="bpm" value={form.avgHeartRate} onChange={(v) => set({ avgHeartRate: v })} />}
          </Field>
        </div>
        <Field label="Notes" optional error={errors.notes}>
          {(p) => <Textarea {...p} maxLength={1000} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />}
        </Field>
      </form>
    </Modal>
  );
}

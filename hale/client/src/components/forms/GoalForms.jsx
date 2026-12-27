import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { Field, Input, NumberInput } from "../ui/Field.jsx";
import { Segmented, ChipGroup, WEEKDAYS } from "../ui/Choice.jsx";
import { GOAL_ICONS } from "../../lib/domains.js";
import { post, patch } from "../../lib/api.js";
import { emitDataChanged } from "../../lib/events.js";
import { distanceUnit, fromDisplayDistance, fromDisplayWater, fromDisplayWeight, toDisplayDistance, toDisplayWater, toDisplayWeight, waterUnit, weightUnit } from "../../lib/units.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const PERIOD_LABEL = { daily: "Every day", weekly: "Every week", once: "One-time" };

// Goal targets are stored in metric; these convert for imperial users.
export function goalUnit(metric, units, fallback) {
  if (metric === "weight") return weightUnit(units);
  if (metric === "distance") return distanceUnit(units);
  if (metric === "water") return waterUnit(units);
  return fallback;
}
export function toDisplayTarget(metric, value, units) {
  if (metric === "weight") return toDisplayWeight(value, units);
  if (metric === "distance") return toDisplayDistance(value, units);
  if (metric === "water") return toDisplayWater(value, units);
  return value;
}
function fromDisplayTarget(metric, value, units) {
  if (metric === "weight") return fromDisplayWeight(value, units);
  if (metric === "distance") return fromDisplayDistance(value, units);
  if (metric === "water") return fromDisplayWater(value, units);
  return Number(value);
}

export function GoalForm({ open, onClose, meta, goal }) {
  const { user, units } = useAuth();
  const toast = useToast();
  const metrics = meta?.goalMetrics ?? {};
  const [form, setForm] = useState({ metric: "steps", period: "daily", target: "", title: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const editing = Boolean(goal);

  const defaultTarget = (metric) => {
    const t = user.targets ?? {};
    const map = { steps: t.steps, caloriesIn: t.calories, protein: t.protein, water: t.water, sleep: t.sleep, activeMinutes: t.activeMinutes, weight: user.profile?.targetWeightKg };
    const v = map[metric] ?? metrics[metric]?.defaultTarget;
    return v == null ? "" : String(toDisplayTarget(metric, v, units));
  };

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (goal) setForm({ metric: goal.metric, period: goal.period, target: String(toDisplayTarget(goal.metric, goal.target, units)), title: goal.title ?? "" });
    else setForm({ metric: "steps", period: "daily", target: defaultTarget("steps"), title: "" });
  }, [open, goal]); // eslint-disable-line react-hooks/exhaustive-deps

  const def = metrics[form.metric];
  const pickMetric = (metric) => setForm({ metric, period: metrics[metric].defaultPeriod, target: defaultTarget(metric), title: "" });

  const submit = async (e) => {
    e.preventDefault();
    if (!(Number(form.target) > 0)) return setErrors({ target: "Enter a target above zero" });
    const body = { target: fromDisplayTarget(form.metric, form.target, units), title: form.title.trim() || undefined };
    setBusy(true);
    setErrors({});
    try {
      if (editing) await patch(`/goals/${goal.id}`, { ...body, title: form.title.trim(), ...(goal.period !== "once" && { period: form.period }) });
      else await post("/goals", { metric: form.metric, period: form.period, ...body });
      toast.success(form.title.trim() || def.label, { title: editing ? "Goal updated" : "Goal added" });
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
      title={editing ? "Edit goal" : "New goal"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" loading={busy}>
            {editing ? "Save goal" : "Add goal"}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="flex flex-col gap-6">
        {!editing && (
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-ink">What do you want to track?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(metrics).map(([key, m]) => {
                const Icon = GOAL_ICONS[key];
                const on = form.metric === key;
                return (
                  <label key={key} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${on ? "border-pandan bg-pandan-soft text-pandan-text" : "border-line-strong text-ink-2 hover:border-ink/40"}`}>
                    <input type="radio" name="metric" className="sr-only" checked={on} onChange={() => pickMetric(key)} />
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {m.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        {def && def.periods.length > 1 && (!editing || goal.period !== "once") && (
          <Segmented label="How often" value={form.period} onChange={(v) => setForm({ ...form, period: v })} options={def.periods.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} size="sm" />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={def?.direction === "atMost" ? "No more than" : form.metric === "weight" ? "Target weight" : "Target"} error={errors.target}>
            {(p) => <NumberInput {...p} min={0} suffix={goalUnit(form.metric, units, def?.unit)} value={form.target} onChange={(v) => setForm({ ...form, target: v })} />}
          </Field>
          <Field label="Name" optional error={errors.title}>
            {(p) => <Input {...p} maxLength={80} placeholder={def?.label} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
          </Field>
        </div>
        {form.metric === "weight" && !editing && <p className="text-sm text-muted">Progress is measured from your latest logged weight to this target.</p>}
      </form>
    </Modal>
  );
}

const REMINDER_PRESETS = {
  water: { title: "Drink a glass of water", time: "10:00" },
  workout: { title: "Time to move", time: "18:00" },
  meal: { title: "Log your lunch", time: "13:00" },
  checkin: { title: "How are you feeling?", time: "21:00" },
  sleep: { title: "Wind down for bed", time: "22:30" },
  custom: { title: "", time: "09:00" },
};
const TYPE_LABEL = { water: "Water", workout: "Workout", meal: "Meal", checkin: "Check-in", sleep: "Bedtime", custom: "Other" };

export function ReminderForm({ open, onClose, reminder, presetType }) {
  const toast = useToast();
  const [form, setForm] = useState({ type: "water", title: "", time: "10:00", days: [0, 1, 2, 3, 4, 5, 6] });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (reminder) setForm({ type: reminder.type, title: reminder.title, time: reminder.time, days: reminder.days });
    else {
      const type = REMINDER_PRESETS[presetType] ? presetType : "water";
      setForm({ type, ...REMINDER_PRESETS[type], days: [0, 1, 2, 3, 4, 5, 6] });
    }
  }, [open, reminder, presetType]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setErrors({ title: "Enter what you want to be reminded about" });
    if (!form.days.length) return setErrors({ days: "Pick at least one day" });
    setBusy(true);
    try {
      const body = { type: form.type, title: form.title.trim(), time: form.time, days: form.days };
      if (reminder) await patch(`/reminders/${reminder.id}`, body);
      else await post("/reminders", { ...body, enabled: true });
      toast.success(`${body.title} at ${body.time}`, { title: reminder ? "Reminder updated" : "Reminder set" });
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
      title={reminder ? "Edit reminder" : "New reminder"}
      description="Reminders appear while Hale is open in your browser."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="reminder-form" loading={busy}>
            {reminder ? "Save reminder" : "Set reminder"}
          </Button>
        </>
      }
    >
      <form id="reminder-form" onSubmit={submit} className="flex flex-col gap-5">
        <Segmented
          label="Type"
          value={form.type}
          onChange={(type) => setForm({ ...form, type, ...(reminder ? {} : REMINDER_PRESETS[type]) })}
          options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))}
          size="sm"
        />
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <Field label="Reminder" error={errors.title}>
            {(p) => <Input {...p} maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
          </Field>
          <Field label="Time" error={errors.time}>
            {(p) => <Input {...p} type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />}
          </Field>
        </div>
        <div>
          <ChipGroup label="Days" values={form.days} onChange={(days) => setForm({ ...form, days })} options={WEEKDAYS} />
          {errors.days && <p className="mt-1 text-sm text-danger">{errors.days}</p>}
        </div>
      </form>
    </Modal>
  );
}

export { TYPE_LABEL as REMINDER_TYPE_LABEL };

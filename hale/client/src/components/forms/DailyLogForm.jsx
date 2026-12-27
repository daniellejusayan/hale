import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { Field, NumberInput } from "../ui/Field.jsx";
import { Segmented } from "../ui/Choice.jsx";
import { put } from "../../lib/api.js";
import { emitDataChanged } from "../../lib/events.js";
import { relativeDay } from "../../lib/dates.js";
import { fromDisplayWater, fromDisplayWeight, toDisplayWater, toDisplayWeight, waterUnit, weightUnit } from "../../lib/units.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const QUALITY = [
  { value: "1", label: "Poor" },
  { value: "2", label: "Fair" },
  { value: "3", label: "Okay" },
  { value: "4", label: "Good" },
  { value: "5", label: "Great" },
];

/** Steps, water, sleep and weight for one day (PUT /daily/:day). Empty = clear. */
export function DailyLogForm({ open, onClose, day, log }) {
  const { units } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      steps: log?.steps ?? "",
      water: log?.waterMl != null ? toDisplayWater(log.waterMl, units) : "",
      sleepHours: log?.sleepHours ?? "",
      sleepQuality: log?.sleepQuality != null ? String(log.sleepQuality) : "",
      weight: log?.weightKg != null ? toDisplayWeight(log.weightKg, units) : "",
    });
  }, [open, log, units]);

  const num = (v) => (v === "" || v == null ? null : Number(v));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await put(`/daily/${day}`, {
        steps: num(form.steps) === null ? null : Math.round(num(form.steps)),
        waterMl: form.water === "" ? null : fromDisplayWater(form.water, units),
        sleepHours: num(form.sleepHours),
        sleepQuality: num(form.sleepQuality),
        weightKg: form.weight === "" ? null : fromDisplayWeight(form.weight, units),
      });
      toast.success(`${relativeDay(day)}'s log is up to date.`, { title: "Saved" });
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
      title={`Daily log: ${relativeDay(day)}`}
      description="Clear a box to remove that value."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="daily-log-form" loading={busy}>
            Save log
          </Button>
        </>
      }
    >
      <form id="daily-log-form" onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
        <Field label="Steps" error={errors.steps} hint="From your phone or watch.">
          {(p) => <NumberInput {...p} min={0} step={1} value={form.steps} onChange={(v) => setForm({ ...form, steps: v })} />}
        </Field>
        <Field label="Water" error={errors.waterMl}>
          {(p) => <NumberInput {...p} min={0} suffix={waterUnit(units)} value={form.water} onChange={(v) => setForm({ ...form, water: v })} />}
        </Field>
        <Field label="Sleep last night" error={errors.sleepHours}>
          {(p) => <NumberInput {...p} min={0} max={24} step={0.25} suffix="hours" value={form.sleepHours} onChange={(v) => setForm({ ...form, sleepHours: v })} />}
        </Field>
        <Field label="Weight" error={errors.weightKg} hint="Your newest weight updates your targets.">
          {(p) => <NumberInput {...p} min={0} suffix={weightUnit(units)} value={form.weight} onChange={(v) => setForm({ ...form, weight: v })} />}
        </Field>
        <Segmented className="sm:col-span-2" label="Sleep quality" value={form.sleepQuality ?? ""} onChange={(v) => setForm({ ...form, sleepQuality: v })} options={QUALITY} size="sm" />
      </form>
    </Modal>
  );
}

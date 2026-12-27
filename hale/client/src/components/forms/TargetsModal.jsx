import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { Field, NumberInput } from "../ui/Field.jsx";
import { get, put } from "../../lib/api.js";
import { fmt } from "../../lib/format.js";
import { fromDisplayWater, toDisplayWater, waterUnit } from "../../lib/units.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { emitDataChanged } from "../../lib/events.js";
import { minCaloriesFor } from "../../lib/health.js";

const FIELDS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
  { key: "sodium", label: "Sodium limit", unit: "mg" },
  { key: "water", label: "Water", unit: "ml" },
  { key: "steps", label: "Steps", unit: "steps" },
  { key: "sleep", label: "Sleep", unit: "h" },
  { key: "activeMinutes", label: "Active minutes a week", unit: "min" },
];

/** Daily targets: recommended (auto) from the profile, or the user's own numbers. */
export function TargetsModal({ open, onClose }) {
  const { user, units, setUser } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    get("/users/me/targets")
      .then((d) => {
        setData(d);
        setForm(Object.fromEntries(FIELDS.map((f) => [f.key, String(f.key === "water" ? toDisplayWater(d.targets[f.key], units) : d.targets[f.key] ?? "")])));
      })
      .catch((err) => toast.error(err.message));
  }, [open, units, toast]);

  const save = async (body, message) => {
    setBusy(true);
    try {
      const d = await put("/users/me/targets", body);
      setUser(d.user);
      emitDataChanged();
      toast.success(message, { title: "Targets saved" });
      onClose();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveCustom = (e) => {
    e.preventDefault();
    const body = { mode: "custom" };
    for (const f of FIELDS) {
      if (form[f.key] === "") continue;
      body[f.key] = f.key === "water" ? fromDisplayWater(form[f.key], units) : Number(form[f.key]);
    }
    save(body, "Your own numbers are in use.");
  };

  const s = data?.suggested;
  const info = s?.info;
  const floor = info?.minCalories ?? minCaloriesFor(user?.profile?.sex);
  const tooLow = form.calories !== "" && form.calories != null && Number(form.calories) > 0 && Number(form.calories) < floor;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Daily targets"
      description={data?.targets.mode === "custom" ? "You're using your own targets." : "These are calculated from your profile and update when your weight or goal changes."}
      footer={
        <>
          <Button variant="ghost" onClick={() => save({ mode: "auto" }, "Targets follow your profile again.")} disabled={busy || !data}>
            Use recommended
          </Button>
          <Button type="submit" form="targets-form" loading={busy}>
            Save my targets
          </Button>
        </>
      }
    >
      {!data ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <form id="targets-form" onSubmit={saveCustom} className="flex flex-col gap-5">
          {s?.computed && (
            <p className="rounded-xl bg-sunken p-4 text-sm text-ink-2">
              Your body burns about <b className="text-ink">{fmt(s.bmr)} kcal</b> at rest and about <b className="text-ink">{fmt(s.tdee)} kcal</b> on a normal day (worked out with the Mifflin–St Jeor formula and your activity level). Recommended intake for your goal: <b className="text-ink">{fmt(s.calories)} kcal</b>.
              {info?.noCutReason === "underweight" && " No calorie cut is applied, because your weight is below the healthy range for your height."}
              {info?.noCutReason === "consideration" && " No calorie cut is applied, because of the pregnancy, breastfeeding or health condition in your profile. Please check these targets with your doctor."}
              {info?.proteinWeightKg != null && user?.profile?.weightKg > info.proteinWeightKg + 0.05 && ` Protein is based on ${fmt(info.proteinWeightKg, 1)} kg, the top of the healthy weight range for your height, because per-kilogram protein advice is meant for a healthy body weight.`}
            </p>
          )}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {FIELDS.map((f) => {
              const unit = f.key === "water" ? waterUnit(units) : f.unit;
              const rec = s ? (f.key === "water" ? toDisplayWater(s[f.key], units) : s[f.key]) : null;
              return (
                <Field key={f.key} label={f.label} error={errors[f.key]} hint={rec != null ? `Recommended: ${fmt(rec)} ${unit}` : undefined}>
                  {(p) => <NumberInput {...p} min={0} suffix={unit} value={form[f.key]} onChange={(v) => setForm({ ...form, [f.key]: v })} />}
                </Field>
              );
            })}
          </div>
          {tooLow && (
            <p role="alert" className="rounded-xl bg-warn-soft p-4 text-sm text-ink">
              <b>{fmt(form.calories)} kcal is very low.</b> Under {fmt(floor)} kcal a day isn't recommended without medical supervision: it can cost muscle, energy and nutrients. You can still save it.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

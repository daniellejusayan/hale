import { useState } from "react";
import { Field, Input, NumberInput } from "../ui/Field.jsx";
import { Segmented, ChipGroup } from "../ui/Choice.jsx";
import { ACTIVITY_ICONS } from "../../lib/domains.js";
import { cmToFeetInches, feetInchesToCm, fromDisplayWeight, isImperial, toDisplayWeight, weightUnit } from "../../lib/units.js";
import { toDay } from "../../lib/dates.js";
import { CONSIDERATIONS, bmiBand, bmiOf, healthyWeightRange, isUnderweight } from "../../lib/health.js";

/** "50.4–67.7 kg" (or lb) for the healthy range at this height. */
function rangeText(heightCm, units) {
  const r = healthyWeightRange(heightCm);
  if (!r) return null;
  return `${toDisplayWeight(r.min, units)}–${toDisplayWeight(r.max, units)} ${weightUnit(units)}`;
}

export const ACTIVITY_LEVELS = [
  { value: "sedentary", label: "Mostly sitting", text: "Desk job and little exercise" },
  { value: "light", label: "Lightly active", text: "Light exercise 1–3 days a week" },
  { value: "moderate", label: "Moderately active", text: "Exercise 3–5 days a week" },
  { value: "active", label: "Very active", text: "Hard exercise 6–7 days a week" },
  { value: "very_active", label: "Athlete", text: "Physical job or training twice a day" },
];

export const NUTRITION_GOALS = [
  { value: "lose", label: "Lose weight", text: "About 500 kcal a day under your needs (roughly 0.5 kg a week)" },
  { value: "maintain", label: "Maintain", text: "Eat to match what you burn" },
  { value: "gain", label: "Build muscle", text: "A small surplus of about 300 kcal a day, with more protein" },
];

// Hale is for adults (18+): the calorie formulas are adult formulas.
const MIN_AGE = 18;
const maxBirth = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_AGE);
  return toDay(d);
};

/** Body measurements in the user's units; the values handed back are always metric. */
export function BodyFields({ profile, onChange, units, errors = {} }) {
  const imperial = isImperial(units);
  const fi = cmToFeetInches(profile.heightCm);
  const [ft, setFt] = useState(fi.ft === "" ? "" : String(fi.ft));
  const [inch, setInch] = useState(fi.inch === "" ? "" : String(fi.inch));
  const [weight, setWeight] = useState(profile.weightKg != null ? String(toDisplayWeight(profile.weightKg, units)) : "");
  const set = (patch) => onChange({ ...profile, ...patch });

  const setImperialHeight = (f, i) => {
    setFt(f);
    setInch(i);
    set({ heightCm: f === "" && i === "" ? null : feetInchesToCm(f, i) });
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Segmented
        className="sm:col-span-2"
        label="Sex (used for calorie maths)"
        value={profile.sex ?? "other"}
        onChange={(v) => set({ sex: v })}
        options={[
          { value: "female", label: "Female" },
          { value: "male", label: "Male" },
          { value: "other", label: "Prefer not to say" },
        ]}
      />
      <Field label="Birth date" hint={`Hale is for adults, ${MIN_AGE} and over.`} error={errors["profile.birthDate"]}>
        {(p) => <Input {...p} type="date" max={maxBirth()} min="1900-01-01" value={profile.birthDate ? String(profile.birthDate).slice(0, 10) : ""} onChange={(e) => set({ birthDate: e.target.value || null })} />}
      </Field>
      {imperial ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold text-ink">Height</legend>
          <div className="grid grid-cols-2 gap-2">
            <Input aria-label="Feet" type="number" inputMode="numeric" min="3" max="8" value={ft} suffix="ft" onChange={(e) => setImperialHeight(e.target.value, inch)} />
            <Input aria-label="Inches" type="number" inputMode="numeric" min="0" max="11" value={inch} suffix="in" onChange={(e) => setImperialHeight(ft, e.target.value)} />
          </div>
          {errors["profile.heightCm"] && <p className="mt-1 text-sm text-danger">{errors["profile.heightCm"]}</p>}
        </fieldset>
      ) : (
        <Field label="Height" error={errors["profile.heightCm"]}>
          {(p) => <NumberInput {...p} min={90} max={250} suffix="cm" value={profile.heightCm ?? ""} onChange={(v) => set({ heightCm: v === "" ? null : Number(v) })} />}
        </Field>
      )}
      <Field label="Weight" error={errors["profile.weightKg"]}>
        {(p) => (
          <NumberInput
            {...p}
            suffix={weightUnit(units)}
            value={weight}
            onChange={(v) => {
              setWeight(v);
              set({ weightKg: v === "" ? null : fromDisplayWeight(v, units) });
            }}
          />
        )}
      </Field>
      <BmiNote profile={profile} units={units} />
    </div>
  );
}

function BmiNote({ profile, units }) {
  const bmi = bmiOf(profile);
  const band = bmiBand(bmi);
  if (!band) return null;
  return (
    <p className={`rounded-xl p-4 text-sm sm:col-span-2 ${band.key === "under" ? "bg-warn-soft text-ink" : "bg-sunken text-ink-2"}`} aria-live="polite">
      Your BMI is <b className="text-ink">{bmi}</b>, {band.label}. A healthy weight for your height is about <b className="text-ink">{rangeText(profile.heightCm, units)}</b>.{" "}
      {band.key === "under" ? "Hale won't set a calorie cut for you. If you're losing weight without trying, please see a doctor." : "BMI is only a rough guide: it doesn't tell muscle from fat."}
    </p>
  );
}

/** Pregnancy, breastfeeding or a medical condition: Hale then skips calorie cuts and high protein. */
export function HealthFields({ profile, onChange }) {
  const values = profile.considerations ?? [];
  const toggle = (v) => onChange({ ...profile, considerations: values.includes(v) ? values.filter((x) => x !== v) : [...values, v] });
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold text-ink">Does any of this apply to you?</legend>
      <p className="mb-2 text-sm text-muted">If so, Hale won't set a calorie cut or a high-protein target, and will suggest checking your targets with a doctor. Leave them all unticked if none apply.</p>
      <div className="flex flex-col gap-2">
        {CONSIDERATIONS.map((c) => (
          <label key={c.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 has-[:checked]:border-pandan has-[:checked]:bg-pandan-soft">
            <input type="checkbox" checked={values.includes(c.value)} onChange={() => toggle(c.value)} className="mt-0.5 size-4 accent-[var(--c-pandan)]" />
            <span className="text-ink">{c.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function GoalFields({ profile, onChange, units, errors = {} }) {
  const [target, setTarget] = useState(profile.targetWeightKg != null ? String(toDisplayWeight(profile.targetWeightKg, units)) : "");
  const set = (patch) => onChange({ ...profile, ...patch });
  const underweight = isUnderweight(profile);
  const healthy = rangeText(profile.heightCm, units);
  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">Your goal</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {NUTRITION_GOALS.map((g) => {
            const blocked = g.value === "lose" && underweight;
            return (
              <label key={g.value} className={`rounded-xl border p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${blocked ? "cursor-not-allowed border-line bg-sunken opacity-60" : "cursor-pointer"} ${profile.goal === g.value ? "border-pandan bg-pandan-soft" : blocked ? "" : "border-line-strong bg-surface hover:border-ink/40"}`}>
                <input type="radio" name="goal" value={g.value} checked={profile.goal === g.value} disabled={blocked} onChange={() => set({ goal: g.value })} className="sr-only" />
                <span className="block font-bold text-ink">{g.label}</span>
                <span className="mt-1 block text-sm text-muted">{blocked ? "Not available: your weight is already below the healthy range for your height." : g.text}</span>
              </label>
            );
          })}
        </div>
        {errors["profile.goal"] && <p className="mt-2 text-sm text-danger">{errors["profile.goal"]}</p>}
        {profile.goal === "lose" && underweight && <p className="mt-2 text-sm text-danger">Your weight is below the healthy range, so please choose Maintain or Build muscle.</p>}
        {profile.goal === "lose" && !underweight && (profile.considerations ?? []).length > 0 && (
          <p className="mt-2 text-sm text-muted">Because of what you told us (pregnancy, breastfeeding or a health condition), Hale won't apply a calorie cut. Ask your doctor what's right for you.</p>
        )}
      </fieldset>
      {profile.goal !== "maintain" && (
        <Field label="Target weight" optional error={errors["profile.targetWeightKg"]} hint={healthy ? `Adds a weight goal you can track. A healthy weight for your height is ${healthy}.` : "Adds a weight goal you can track."}>
          {(p) => (
            <NumberInput
              {...p}
              suffix={weightUnit(units)}
              value={target}
              onChange={(v) => {
                setTarget(v);
                set({ targetWeightKg: v === "" ? null : fromDisplayWeight(v, units) });
              }}
            />
          )}
        </Field>
      )}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">How active are you?</legend>
        <div className="flex flex-col gap-2">
          {ACTIVITY_LEVELS.map((a) => (
            <label key={a.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${profile.activityLevel === a.value ? "border-pandan bg-pandan-soft" : "border-line-strong bg-surface hover:border-ink/40"}`}>
              <input type="radio" name="activity" value={a.value} checked={profile.activityLevel === a.value} onChange={() => set({ activityLevel: a.value })} className="size-4 accent-[var(--c-pandan)]" />
              <span>
                <span className="block font-bold text-ink">{a.label}</span>
                <span className="block text-sm text-muted">{a.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function FavoriteActivities({ meta, value = [], onChange }) {
  const options = (meta?.activities ?? []).filter((a) => a.key !== "other").map((a) => ({ value: a.key, label: a.label, icon: ACTIVITY_ICONS[a.key] }));
  return <ChipGroup label="Activities you enjoy" values={value} onChange={onChange} options={options} />;
}

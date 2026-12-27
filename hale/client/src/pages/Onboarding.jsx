import { useState } from "react";
import { useNavigate } from "react-router";
import { Logo } from "../components/ui/Logo.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Segmented } from "../components/ui/Choice.jsx";
import { BodyFields, GoalFields, FavoriteActivities, HealthFields } from "../components/forms/ProfileFields.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useMeta } from "../hooks/useMeta.js";
import { post } from "../lib/api.js";
import { fmt } from "../lib/format.js";
import { fmtWater } from "../lib/units.js";

const STEPS = ["About you", "Your goal", "Your targets"];

export default function Onboarding() {
  const { user, updateMe } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const meta = useMeta();
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState(user.preferences?.units ?? "metric");
  const [profile, setProfile] = useState({ sex: "other", activityLevel: "light", goal: "maintain", favoriteActivities: [], considerations: [], ...user.profile });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);

  const missing = [];
  if (!profile.birthDate) missing.push("birth date");
  if (!profile.heightCm) missing.push("height");
  if (!profile.weightKg) missing.push("weight");

  // Step 2 → save the profile so the server calculates the targets we show on step 3.
  const saveProfile = async () => {
    setBusy(true);
    setErrors({});
    try {
      const { favoriteActivities, ...rest } = profile;
      const clean = Object.fromEntries(Object.entries(rest).filter(([k]) => ["sex", "birthDate", "heightCm", "weightKg", "activityLevel", "goal", "targetWeightKg", "considerations"].includes(k)));
      const u = await updateMe({ profile: { ...clean, favoriteActivities }, preferences: { units } });
      setSaved(u);
      setStep(2);
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
      if (Object.keys(err.fields || {}).some((k) => /birthDate|heightCm|weightKg/.test(k))) setStep(0);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      await post("/goals/starter");
      await updateMe({ onboarded: true });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  const t = saved?.targets;
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-18 max-w-3xl items-center px-5 sm:px-8">
        <Logo />
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 sm:px-8">
        <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Setup progress">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-pandan" : "bg-line"}`} />
              <p className={`mt-2 text-sm ${i === step ? "font-bold text-ink" : "text-muted"}`}>
                Step {i + 1}: {label}
              </p>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <section>
            <div className="rule-head">
              <h1 className="text-[2rem] font-extrabold">Hi {user.name.split(" ")[0]}, let's set up your targets</h1>
              <p className="mt-1 text-muted">We use these to estimate how many calories and how much protein and water you need.</p>
            </div>
            <div className="mt-6 flex flex-col gap-6">
              <Segmented label="Units" value={units} onChange={setUnits} options={[{ value: "metric", label: "Metric (kg, cm)" }, { value: "imperial", label: "Imperial (lb, ft)" }]} />
              <BodyFields key={units} profile={profile} onChange={setProfile} units={units} errors={errors} />
              <HealthFields profile={profile} onChange={setProfile} />
              <FavoriteActivities meta={meta} value={profile.favoriteActivities} onChange={(v) => setProfile({ ...profile, favoriteActivities: v })} />
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
              {missing.length > 0 && <p className="mr-auto text-sm text-muted">Still needed: {missing.join(", ")}.</p>}
              <Button size="lg" onClick={() => setStep(1)} disabled={missing.length > 0}>
                Continue
              </Button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <div className="rule-head">
              <h1 className="text-[2rem] font-extrabold">What are you working towards?</h1>
              <p className="mt-1 text-muted">You can change this any time in Settings.</p>
            </div>
            <div className="mt-6">
              <GoalFields key={units} profile={profile} onChange={setProfile} units={units} errors={errors} />
            </div>
            <div className="mt-8 flex justify-between gap-3">
              <Button variant="ghost" size="lg" onClick={() => setStep(0)}>
                Back
              </Button>
              <Button size="lg" onClick={saveProfile} loading={busy}>
                Calculate my targets
              </Button>
            </div>
          </section>
        )}

        {step === 2 && t && (
          <section>
            <div className="rule-head">
              <h1 className="text-[2rem] font-extrabold">Your daily targets</h1>
              <p className="mt-1 text-muted">Calculated from your body, activity level and goal. Edit any of them later under Nutrition or Settings.</p>
            </div>
            <dl className="mt-6 grid grid-cols-2 border-t-4 border-rule sm:grid-cols-3">
              {[
                ["Calories", `${fmt(t.calories)} kcal`],
                ["Protein", `${fmt(t.protein)} g`],
                ["Carbs", `${fmt(t.carbs)} g`],
                ["Fat", `${fmt(t.fat)} g`],
                ["Water", fmtWater(t.water, units)],
                ["Steps", fmt(t.steps)],
              ].map(([label, value]) => (
                <div key={label} className="border-b border-line py-4 pr-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="mt-0.5 text-2xl font-bold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {profile.goal === "lose" && (profile.considerations ?? []).length > 0 && (
              <p className="mt-4 rounded-xl bg-sunken p-4 text-sm text-ink-2">
                These targets have no calorie cut and use a moderate amount of protein, because of what you told us. Please check them with your doctor or a dietitian.
              </p>
            )}
            <p className="mt-4 text-sm text-muted">
              We'll also add a few starter goals (steps, workouts, water and check-ins) so your dashboard isn't empty. These are estimates, not medical advice.
            </p>
            <div className="mt-8 flex justify-between gap-3">
              <Button variant="ghost" size="lg" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button size="lg" onClick={finish} loading={busy}>
                Go to my dashboard
              </Button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

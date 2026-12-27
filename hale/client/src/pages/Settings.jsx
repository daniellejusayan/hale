import { useState } from "react";
import { FileJson } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useMeta } from "../hooks/useMeta.js";
import { post, put } from "../lib/api.js";
import { fmt } from "../lib/format.js";
import { fmtWater } from "../lib/units.js";
import { PageHeader, Section } from "../components/ui/Section.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Field, Input, PasswordInput } from "../components/ui/Field.jsx";
import { Segmented, Switch } from "../components/ui/Choice.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { BodyFields, GoalFields, FavoriteActivities, HealthFields } from "../components/forms/ProfileFields.jsx";
import { TargetsModal } from "../components/forms/TargetsModal.jsx";

const PROFILE_KEYS = ["sex", "birthDate", "heightCm", "weightKg", "activityLevel", "goal", "targetWeightKg", "favoriteActivities", "considerations"];

function ProfileSection() {
  const { user, units, updateMe } = useAuth();
  const toast = useToast();
  const meta = useMeta();
  const [name, setName] = useState(user.name);
  const [profile, setProfile] = useState({ sex: "other", activityLevel: "light", goal: "maintain", favoriteActivities: [], considerations: [], ...user.profile });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const clean = Object.fromEntries(PROFILE_KEYS.filter((k) => k in profile).map((k) => [k, profile[k] === "" ? null : profile[k]]));
      await updateMe({ name: name.trim(), profile: clean });
      toast.success("Your targets were updated to match.", { title: "Profile saved" });
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Profile" description="Used to calculate your calorie, protein and water targets.">
      <form onSubmit={save} className="flex flex-col gap-6 ">
        <Field label="Name" error={errors.name} className="max-w-sm">
          {(p) => <Input {...p} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <BodyFields key={`body-${units}`} profile={profile} onChange={setProfile} units={units} errors={errors} />
        <HealthFields profile={profile} onChange={setProfile} />
        <GoalFields key={`goal-${units}`} profile={profile} onChange={setProfile} units={units} errors={errors} />
        <FavoriteActivities meta={meta} value={profile.favoriteActivities} onChange={(v) => setProfile({ ...profile, favoriteActivities: v })} />
        <Button type="submit" loading={busy} className="self-start">
          Save profile
        </Button>
      </form>
    </Section>
  );
}

function TargetsSection() {
  const { user, units } = useAuth();
  const [open, setOpen] = useState(false);
  const t = user.targets ?? {};
  return (
    <Section title="Daily targets" description={t.mode === "custom" ? "You set these yourself." : "Calculated from your profile. They update when your weight or goal changes."} action={<Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Edit targets</Button>}>
      <dl className="grid grid-cols-2 sm:grid-cols-4">
        {[
          ["Calories", `${fmt(t.calories)} kcal`],
          ["Protein", `${fmt(t.protein)} g`],
          ["Carbs", `${fmt(t.carbs)} g`],
          ["Fat", `${fmt(t.fat)} g`],
          ["Fiber", `${fmt(t.fiber)} g`],
          ["Water", fmtWater(t.water, units)],
          ["Steps", fmt(t.steps)],
          ["Sleep", `${fmt(t.sleep, 1)} h`],
        ].map(([label, value]) => (
          <div key={label} className="border-b border-line py-3 pr-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-bold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <TargetsModal open={open} onClose={() => setOpen(false)} />
    </Section>
  );
}

function PreferencesSection() {
  const { user, updateMe } = useAuth();
  const toast = useToast();
  const prefs = user.preferences ?? {};
  const n = prefs.notifications ?? {};

  const save = async (changes, message) => {
    try {
      await updateMe({ preferences: changes });
      if (message) toast.success(message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleBrowser = async (on) => {
    if (on && "Notification" in window && Notification.permission !== "granted") {
      const result = await Notification.requestPermission();
      if (result !== "granted") return toast.info("Your browser blocked notifications. Allow them in the site settings to turn this on.");
    }
    save({ notifications: { browser: on } });
  };

  return (
    <Section title="Preferences">
      <div className="flex flex-col gap-6 ">
        <Segmented label="Units" value={prefs.units ?? "metric"} onChange={(v) => save({ units: v }, v === "imperial" ? "Showing pounds, miles and fluid ounces." : "Showing kilograms, kilometres and millilitres.")} options={[{ value: "metric", label: "Metric" }, { value: "imperial", label: "Imperial" }]} />
        <Segmented label="Theme" value={prefs.theme ?? "system"} onChange={(v) => save({ theme: v })} options={[{ value: "system", label: "Match my device" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        <Segmented label="Weeks start on" value={String(prefs.weekStartsOn ?? 1)} onChange={(v) => save({ weekStartsOn: Number(v) })} options={[{ value: "1", label: "Monday" }, { value: "0", label: "Sunday" }]} />
        <div className="hairline">
          <Switch label="Reminders" description="Show your reminders while Hale is open." checked={n.reminders !== false} onChange={(v) => save({ notifications: { reminders: v } })} />
          <Switch label="Goal celebrations" description="Get a notification when you complete a goal." checked={n.achievements !== false} onChange={(v) => save({ notifications: { achievements: v } })} />
          <Switch label="System notifications" description="Also show reminders as notifications from your browser." checked={Boolean(n.browser)} onChange={toggleBrowser} disabled={!("Notification" in window)} />
        </div>
      </div>
    </Section>
  );
}

function SecuritySection() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  if (user.isDemo) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await put("/users/me/password", form);
      setForm({ currentPassword: "", newPassword: "" });
      toast.success("Use your new password next time you log in.", { title: "Password changed" });
    } catch (err) {
      setErrors(err.fields || { currentPassword: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Password">
      <form onSubmit={submit} className="grid max-w-2xl gap-4  sm:grid-cols-2">
        <Field label="Current password" error={errors.currentPassword}>
          {(p) => <PasswordInput {...p} autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />}
        </Field>
        <Field label="New password" error={errors.newPassword} hint="At least 8 characters, with a letter and a number.">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />}
        </Field>
        <Button type="submit" variant="secondary" loading={busy} disabled={!form.currentPassword || !form.newPassword} className="self-start">
          Change password
        </Button>
      </form>
    </Section>
  );
}

function DataSection() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await post("/users/me/delete", user.isDemo ? {} : { password });
      toast.success("Your account and all your data were deleted.", { title: "Account deleted" });
      signOut("/");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Section title="Your data">
      <div className="flex flex-col gap-4 ">
        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/users/me/export" download className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-4 font-bold text-ink hover:bg-sunken">
            <FileJson aria-hidden className="size-4" /> Export all my data
          </a>
          <p className="text-sm text-muted">A JSON file with everything you've logged.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft/50 p-4">
          <p className="flex-1 text-sm text-ink-2">Deleting your account removes your profile and every workout, meal, check-in and goal. This can't be undone.</p>
          <Button variant="dangerGhost" onClick={() => setOpen(true)}>
            Delete account
          </Button>
        </div>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Delete your account?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Keep my account
            </Button>
            <Button variant="danger" onClick={remove} loading={busy} disabled={!user.isDemo && !password}>
              Delete everything
            </Button>
          </>
        }
      >
        <p className="text-ink-2">All of your data will be permanently deleted.</p>
        {!user.isDemo && (
          <Field label="Enter your password to confirm" error={error} className="mt-4">
            {(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
        )}
        {user.isDemo && error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Modal>
    </Section>
  );
}

export default function Settings() {
  const { user } = useAuth();
  return (
    <div>
      <PageHeader title="Settings" description={`Signed in as ${user.email.endsWith("@demo.invalid") ? "a demo user" : user.email}`} />
      <div className="flex max-w-4xl flex-col gap-14">
        <ProfileSection />
        <TargetsSection />
        <PreferencesSection />
        <SecuritySection />
        <DataSection />
      </div>
    </div>
  );
}

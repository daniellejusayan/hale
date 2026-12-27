import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Check, Lightbulb } from "lucide-react";
import { Logo } from "../components/ui/Logo.jsx";
import { Button, ButtonLink } from "../components/ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useMeta } from "../hooks/useMeta.js";

/** The hero picture: a day summarised like a nutrition label. */
function DailyFacts() {
  const rows = [
    { label: "Active minutes", value: "45 min" },
    { label: "Steps", value: "8,412", note: "Goal met" },
    { label: "Water", value: "1.75 L" },
    { label: "Sleep", value: "7 h 20 min" },
    { label: "Mood", value: "Good" },
  ];
  const macros = [
    { label: "Protein", value: "82 g", pct: 89 },
    { label: "Carbs", value: "190 g", pct: 68 },
    { label: "Fat", value: "51 g", pct: 84 },
  ];
  return (
    <figure aria-label="Example of a day in Hale" className="panel mx-auto w-full max-w-md border-2 border-rule px-5 py-5 sm:px-6">
      <p className="display text-[2rem] leading-none font-extrabold" style={{ fontStretch: "118%" }}>
        Daily facts
      </p>
      <p className="mt-1 text-sm text-muted">Sunday, 20 December</p>
      <div className="mt-3 border-t-[10px] border-rule pt-2">
        <div className="flex items-baseline justify-between">
          <p className="display text-lg font-bold">Calories eaten</p>
          <p className="text-lg font-bold text-ink">
            1,520 <span className="text-base font-normal text-muted">/ 1,970 kcal</span>
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-turmeric-soft">
          <div className="h-full w-[77%] rounded-full bg-turmeric" />
        </div>
      </div>
      <div className="mt-3 border-t-4 border-rule">
        {macros.map((m) => (
          <div key={m.label} className="flex justify-between border-b border-line py-1.5 text-[15px]">
            <span className="pl-4 text-ink-2">{m.label}</span>
            <span className="num text-ink">
              {m.value} <span className="inline-block w-12 text-right font-bold">{m.pct}%</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 border-t-4 border-rule">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between border-b border-line py-1.5 text-[15px]">
            <span className="font-bold text-ink">{r.label}</span>
            <span className="flex items-center gap-2 text-ink">
              {r.note && (
                <span className="inline-flex items-center gap-1 rounded-full bg-pandan-soft px-2 text-xs font-bold text-pandan-text">
                  <Check aria-hidden className="size-3" /> {r.note}
                </span>
              )}
              {r.value}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-4 flex gap-2 border-t-[10px] border-rule pt-3 text-sm text-ink-2">
        <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-turmeric-text" />
        Add a strength session this week. You've done one so far, and two keep muscles and bones strong.
      </figcaption>
    </figure>
  );
}

const FEATURES = [
  {
    name: "Fitness",
    tone: "bg-beet",
    text: "Log runs, rides, swims, strength sessions and ten more activities. Duration, distance and an editable calorie estimate based on your weight.",
  },
  {
    name: "Nutrition",
    tone: "bg-turmeric",
    text: "Search almost 80 common foods, including Thai and Filipino dishes, save your own, or type in any meal. Calories, macros and key vitamins and minerals add up as you go.",
  },
  {
    name: "Mind",
    tone: "bg-pea",
    text: "Quick mood, stress and energy check-ins, a private journal, gratitude notes and a guided breathing exercise for stressful moments.",
  },
  {
    name: "Goals and reminders",
    tone: "bg-pandan",
    text: "Daily and weekly goals with progress bars and streaks, plus reminders for water, workouts, meals and bedtime.",
  },
];

const STEPS = [
  { title: "Tell Hale about you", text: "Height, weight, activity level and whether you want to lose, maintain or gain weight." },
  { title: "Get your daily targets", text: "Calories, protein, carbs, fat, water and steps, calculated for you. Change any number you like." },
  { title: "Log, check in, improve", text: "Charts show your trends over weeks and months, and the coach suggests what to work on next." },
];

export default function Landing() {
  const { startDemo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const meta = useMeta();
  const [starting, setStarting] = useState(false);
  const demoOn = meta?.features?.demo !== false;

  const tryDemo = async () => {
    setStarting(true);
    try {
      await startDemo();
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.message, { title: "Couldn't start the demo" });
      setStarting(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-18 max-w-6xl items-center gap-3 px-5 sm:px-8">
        <Logo />
        <nav className="ml-auto flex items-center gap-2" aria-label="Account">
          <ButtonLink to="/login" variant="ghost">
            Log in
          </ButtonLink>
          <ButtonLink to="/register" className="hidden sm:inline-flex">
            Create account
          </ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-28">
          <div>
            <h1 className="text-[2.6rem] leading-[1.04] font-extrabold sm:text-[3.6rem]" style={{ fontStretch: "118%" }}>
              Know how your day is really going.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              Log workouts, meals, water, sleep and mood in seconds. Hale turns them into daily targets, tracks your goals and tells you what to focus on next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/register" size="lg">
                Create free account
              </ButtonLink>
              {demoOn && (
                <Button variant="secondary" size="lg" onClick={tryDemo} loading={starting}>
                  {starting ? "Preparing sample data…" : "Try the demo"}
                </Button>
              )}
            </div>
            <p className="mt-4 text-sm text-muted">The demo fills a temporary account with 30 days of sample data. No email needed.</p>
          </div>
          <DailyFacts />
        </section>

        <section aria-labelledby="features-title" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="rule-head">
              <h2 id="features-title" className="text-[1.75rem] font-extrabold sm:text-[2.25rem]">
                Your whole day in one place
              </h2>
            </div>
            <ul className="mt-8 grid gap-x-12 sm:grid-cols-2">
              {FEATURES.map((f) => (
                <li key={f.name} className="border-t border-line py-6">
                  <h3 className="flex items-center gap-3 text-xl font-bold">
                    <span aria-hidden className={`h-3 w-8 rounded-sm ${f.tone}`} />
                    {f.name}
                  </h3>
                  <p className="mt-2 max-w-md text-ink-2">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="rule-head">
            <h2 id="how-title" className="text-[1.75rem] font-extrabold sm:text-[2.25rem]">
              How it works
            </h2>
          </div>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <p className="display text-4xl font-extrabold text-pandan-text" aria-hidden>
                  {i + 1}
                </p>
                <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
                <p className="mt-1 text-ink-2">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 flex flex-wrap items-center gap-4 rounded-2xl bg-pandan-soft px-6 py-6">
            <p className="flex-1 text-lg font-bold text-ink">Your data stays yours. Export it or delete your account at any time.</p>
            <ButtonLink to="/register" size="lg">
              Get started
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted sm:px-8">
          <Logo className="scale-90" />
          <p>Built with MongoDB, Express, React and Node.js.</p>
          <p className="sm:ml-auto">Hale offers general wellness information, not medical advice.</p>
          <Link to="/login" className="font-bold text-ink-2 hover:text-ink">
            Log in
          </Link>
        </div>
      </footer>
    </div>
  );
}

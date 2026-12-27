import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus, Minus, Droplet, Dumbbell, Utensils, Smile, Flame, PencilLine } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { post } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { greeting, isValidDay, relativeDay, todayLocal, formatDay } from "../lib/dates.js";
import { fmt, fmtHours, fmtMinutes, plural } from "../lib/format.js";
import { fmtWater, fmtWeight, glassMl, fmtDistance, toDisplayWater, waterUnit } from "../lib/units.js";
import { ACTIVITY_ICONS, GOAL_DOMAIN, GOAL_ICONS } from "../lib/domains.js";
import { MEAL_LABELS } from "../lib/nutrition.js";
import { Section, ErrorNote, Skeleton } from "../components/ui/Section.jsx";
import { Meter, Bar } from "../components/ui/Meter.jsx";
import { Button, ButtonLink } from "../components/ui/Button.jsx";
import { DayNav } from "../components/ui/DayNav.jsx";
import { MoodFace, MOOD_LABELS } from "../components/ui/MoodFace.jsx";
import { TimeChart } from "../components/charts/TimeChart.jsx";
import { InsightCard } from "../components/InsightCard.jsx";
import { DailyLogForm } from "../components/forms/DailyLogForm.jsx";

/** A figure inside the summary sentence, underlined in its area's colour. */
function N({ children, tone }) {
  const decoration = { fitness: "decoration-beet", nutrition: "decoration-turmeric", mind: "decoration-pea", water: "decoration-water" }[tone];
  return <span className={`font-extrabold whitespace-nowrap text-ink underline decoration-[3px] underline-offset-[7px] ${decoration}`}>{children}</span>;
}

function joinParts(parts) {
  if (parts.length === 1) return parts[0];
  return parts.flatMap((p, i) => (i === 0 ? [p] : i === parts.length - 1 ? [" and ", p] : [", ", p]));
}

/** "So far today you've eaten 1,240 of 1,970 kcal, moved for 35 min and walked 6,120 steps." */
function DaySentence({ row, targets, units, day }) {
  const today = day === todayLocal();
  const v = (present, past) => (today ? present : past);
  const parts = [];
  if (row.mealEntries > 0)
    parts.push(
      <span key="kcal">
        {v("eaten", "ate")} <N tone="nutrition">{fmt(row.calories)} kcal</N>
        {targets?.calories ? ` of ${fmt(targets.calories)}` : ""}
      </span>,
    );
  if (row.activeMinutes > 0)
    parts.push(
      <span key="move">
        moved for <N tone="fitness">{fmtMinutes(row.activeMinutes)}</N>
      </span>,
    );
  if (row.steps)
    parts.push(
      <span key="steps">
        walked <N tone="fitness">{fmt(row.steps)} steps</N>
      </span>,
    );
  if (row.waterMl)
    parts.push(
      <span key="water">
        {v("drunk", "drank")} <N tone="water">{fmtWater(row.waterMl, units)}</N> of water
      </span>,
    );
  if (row.sleepHours != null)
    parts.push(
      <span key="sleep">
        slept <N tone="mind">{fmtHours(row.sleepHours)}</N>
      </span>,
    );

  if (!parts.length) {
    return (
      <p className="display text-[1.6rem] leading-snug font-semibold sm:text-[2.1rem]">
        {today ? "Nothing logged yet today. Start with a meal, a workout or a glass of water." : `Nothing was logged on ${formatDay(day)}.`}
      </p>
    );
  }
  const mood = row.mood != null ? MOOD_LABELS[Math.round(row.mood)]?.toLowerCase() : null;
  return (
    <p className="display text-[1.6rem] leading-[1.45] font-semibold text-ink-2 sm:text-[2.1rem]">
      {today ? "So far today you've " : `On ${formatDay(day, { weekday: "long" })} you `}
      {joinParts(parts)}.
      {mood && (
        <>
          {" "}
          {today ? "You're feeling " : "You felt "}
          <N tone="mind">{mood}</N>.
        </>
      )}
    </p>
  );
}

export default function Dashboard() {
  const { user, units } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const day = isValidDay(params.get("day")) && params.get("day") <= todayLocal() ? params.get("day") : todayLocal();
  const isToday = day === todayLocal();
  const [bodyOpen, setBodyOpen] = useState(params.get("body") === "1");

  const summary = useApi(`/stats/summary?day=${day}`);
  const goals = useApi("/goals");
  const insights = useApi("/insights");
  const workouts = useApi(`/workouts?from=${day}&to=${day}`);
  const meals = useApi(`/meals?day=${day}`);
  const moods = useApi(`/mind/mood?from=${day}&to=${day}`);

  const setDay = (d) => {
    const next = new URLSearchParams(params);
    if (d === todayLocal()) next.delete("day");
    else next.set("day", d);
    next.delete("body");
    setParams(next, { replace: true });
  };

  const water = async (direction) => {
    try {
      await post(`/daily/${day}/increment`, { field: "waterMl", amount: direction * glassMl(units) });
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const s = summary.data;
  const row = s?.today;
  const t = s?.targets ?? user.targets ?? {};
  const remaining = row ? t.calories - (row.calories ?? 0) : null;
  const firstName = user.name.split(" ")[0];
  const lastMood = moods.data?.[0];
  const mealGroups = Object.keys(MEAL_LABELS)
    .map((type) => {
      const items = (meals.data ?? []).filter((m) => m.mealType === type);
      return { type, items, kcal: items.reduce((a, m) => a + (m.nutrients?.calories ?? 0), 0) };
    })
    .filter((g) => g.items.length);

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold sm:text-[2.125rem]">{isToday ? `${greeting()}, ${firstName}` : relativeDay(day)}</h1>
          <p className="text-muted">{formatDay(day)}</p>
        </div>
        <DayNav day={day} onChange={setDay} />
      </header>

      <ErrorNote error={summary.error} onRetry={summary.reload} />

      <div className="max-w-4xl">
        {row ? <DaySentence row={row} targets={t} units={units} day={day} /> : <Skeleton className="h-24 w-full" />}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => water(1)}>
          <Droplet aria-hidden className="size-4 text-water" /> Add {fmtWater(glassMl(units), units)} water
        </Button>
        <ButtonLink to={`/fitness?new=1${isToday ? "" : `&day=${day}`}`} variant="secondary">
          <Dumbbell aria-hidden className="size-4 text-beet" /> Log workout
        </ButtonLink>
        <ButtonLink to={`/nutrition?add=1${isToday ? "" : `&day=${day}`}`} variant="secondary">
          <Utensils aria-hidden className="size-4 text-turmeric" /> Add food
        </ButtonLink>
        <ButtonLink to="/mind?checkin=1" variant="secondary">
          <Smile aria-hidden className="size-4 text-pea" /> Check in
        </ButtonLink>
      </div>

      <div className="mt-10 grid gap-x-10 gap-y-12 lg:grid-cols-[1.35fr_1fr]">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-12">
          <Section title="Nutrition" action={<Link to={`/nutrition${isToday ? "" : `?day=${day}`}`} className="text-sm font-bold text-pandan-text hover:underline">Open nutrition</Link>}>
            {row ? (
              <>
                <div className="mb-3 flex flex-wrap items-end gap-x-8 gap-y-2">
                  <div>
                    <p className="text-sm text-muted">{remaining >= 0 ? "Calories left" : "Over your target by"}</p>
                    <p className="text-[2.6rem] leading-none font-bold text-ink">
                      {fmt(Math.abs(remaining))}
                      <span className="ml-1 text-lg font-normal text-muted">kcal</span>
                    </p>
                  </div>
                  <p className="pb-1 text-sm text-muted">
                    {fmt(row.calories ?? 0)} eaten of {fmt(t.calories)} kcal
                    {row.caloriesBurned > 0 && (
                      <>
                        <br />
                        <Flame aria-hidden className="inline size-3.5 align-[-2px] text-beet" /> {fmt(row.caloriesBurned)} kcal burned in workouts
                      </>
                    )}
                  </p>
                </div>
                <div className="hairline border-t-4 border-rule">
                  <Meter label="Calories" value={row.calories ?? 0} target={t.calories} unit="kcal" domain="nutrition" />
                  <Meter label="Protein" value={row.protein ?? 0} target={t.protein} unit="g" domain="nutrition" />
                  <Meter label="Carbs" value={row.carbs ?? 0} target={t.carbs} unit="g" domain="nutrition" />
                  <Meter label="Fat" value={row.fat ?? 0} target={t.fat} unit="g" domain="nutrition" />
                  <Meter label="Fiber" value={row.fiber ?? 0} target={t.fiber} unit="g" domain="nutrition" />
                </div>
                {mealGroups.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {mealGroups.map((g) => (
                      <li key={g.type} className="rounded-full bg-turmeric-soft px-3 py-1 text-sm text-turmeric-text">
                        <span className="font-bold">{MEAL_LABELS[g.type]}</span> {fmt(g.kcal)} kcal
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-muted">No meals logged {isToday ? "yet today" : "on this day"}.</p>
                )}
              </>
            ) : (
              <Skeleton className="h-56" />
            )}
          </Section>

          {s && (
            <Section title="Last 7 days" description="Calories eaten each day against your target.">
              <TimeChart
                title=""
                rows={s.last7}
                series={[{ key: "calories", label: "Eaten", colorVar: "--c-turmeric", type: "bar", unit: "kcal" }]}
                reference={[{ value: t.calories, label: `Target ${fmt(t.calories)} kcal` }]}
                height={200}
                loading={summary.loading}
              />
            </Section>
          )}

          <Section title="Goals" action={<Link to="/goals" className="text-sm font-bold text-pandan-text hover:underline">All goals</Link>}>
            {goals.data ? (
              goals.data.filter((g) => g.active).length ? (
                <ul className="hairline">
                  {goals.data
                    .filter((g) => g.active)
                    .slice(0, 5)
                    .map((g) => {
                      const Icon = GOAL_ICONS[g.metric];
                      return (
                        <li key={g.id} className="py-3">
                          <div className="mb-1.5 flex items-baseline justify-between gap-3">
                            <p className="flex min-w-0 items-center gap-2 text-[15px] text-ink">
                              <Icon aria-hidden className="size-4 shrink-0 text-muted" />
                              <span className="truncate">{g.title || g.label}</span>
                            </p>
                            <p className="num shrink-0 text-sm text-muted">
                              {g.period === "once" ? `${g.percent}% of the way` : `${fmt(g.current, 1)} of ${fmt(g.target)} ${g.unit}`}
                              {g.met && <span className="ml-2 font-bold text-pandan-text">Done</span>}
                            </p>
                          </div>
                          <Bar value={g.percent} domain={GOAL_DOMAIN[g.metric]} label={g.title || g.label} />
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="text-muted">
                  No goals yet. <Link to="/goals" className="font-bold text-pandan-text hover:underline">Set your first goal</Link>
                </p>
              )
            ) : (
              <Skeleton className="h-40" />
            )}
          </Section>
        </div>

        {/* Right column */}
        <div className="flex min-w-0 flex-col gap-12">
          <Section title="Activity" action={<Link to="/fitness" className="text-sm font-bold text-pandan-text hover:underline">Open fitness</Link>}>
            {row ? (
              <>
                <div className="hairline">
                  <Meter label="Steps" value={row.steps ?? 0} target={t.steps} domain="fitness" />
                  <Meter label="Active minutes this week" value={s.week.activeMinutes} target={t.activeMinutes || 150} unit="min" domain="fitness" />
                </div>
                {workouts.data?.length ? (
                  <ul className="mt-3 flex flex-col gap-2">
                    {workouts.data.map((w) => {
                      const Icon = ACTIVITY_ICONS[w.type];
                      return (
                        <li key={w.id} className="flex items-center gap-3 rounded-xl bg-beet-soft px-3 py-2.5">
                          <Icon aria-hidden className="size-5 text-beet-text" />
                          <span className="min-w-0 flex-1 truncate font-bold text-ink">{w.title || w.type.charAt(0).toUpperCase() + w.type.slice(1)}</span>
                          <span className="num text-sm text-ink-2">
                            {fmtMinutes(w.durationMin)}
                            {w.distanceKm ? `, ${fmtDistance(w.distanceKm, units)}` : ""}, {fmt(w.calories)} kcal
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    No workouts {isToday ? "yet today" : "on this day"}. {s.week.workouts > 0 && `${plural(s.week.workouts, "workout")} this week so far.`}
                  </p>
                )}
              </>
            ) : (
              <Skeleton className="h-40" />
            )}
          </Section>

          <Section
            title="Water, sleep and weight"
            action={
              <Button variant="ghost" size="sm" onClick={() => setBodyOpen(true)}>
                <PencilLine aria-hidden className="size-4" /> Update
              </Button>
            }
          >
            {row ? (
              <div>
                <div className="flex items-center gap-3 border-b border-line pb-3">
                  <div className="min-w-0 flex-1">
                    <Meter label="Water" value={toDisplayWater(row.waterMl ?? 0, units)} target={toDisplayWater(t.water, units)} unit={waterUnit(units)} domain="water" />
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => water(-1)} disabled={!row.waterMl} className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong text-ink hover:bg-sunken disabled:opacity-40" aria-label="Remove a glass of water">
                      <Minus className="size-4" />
                    </button>
                    <button type="button" onClick={() => water(1)} className="inline-flex size-9 items-center justify-center rounded-lg bg-water text-white hover:brightness-110 dark:text-paper" aria-label="Add a glass of water">
                      <Plus className="size-4" />
                    </button>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-4 pt-3">
                  <div>
                    <dt className="text-sm text-muted">Sleep</dt>
                    <dd className="text-xl font-bold text-ink">{row.sleepHours != null ? fmtHours(row.sleepHours) : "–"}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted">Weight</dt>
                    <dd className="text-xl font-bold text-ink">{fmtWeight(row.weightKg ?? s.weight.latest, units)}</dd>
                    {s.weight.change30 != null && s.weight.change30 !== 0 && (
                      <dd className="text-sm text-muted">
                        {s.weight.change30 > 0 ? "+" : "−"}
                        {fmtWeight(Math.abs(s.weight.change30), units)} in 30 days
                      </dd>
                    )}
                  </div>
                </dl>
              </div>
            ) : (
              <Skeleton className="h-32" />
            )}
          </Section>

          <Section title="Mind" action={<Link to="/mind" className="text-sm font-bold text-pandan-text hover:underline">Open mind</Link>}>
            <div>
              {lastMood ? (
                <div className="flex items-center gap-4">
                  <MoodFace mood={lastMood.mood} className="size-12 text-pea" />
                  <div>
                    <p className="font-bold text-ink">Feeling {MOOD_LABELS[lastMood.mood].toLowerCase()}</p>
                    <p className="text-sm text-muted">
                      {lastMood.stress ? `Stress ${lastMood.stress} out of 5` : ""}
                      {lastMood.stress && row?.mindfulMinutes ? ", " : ""}
                      {row?.mindfulMinutes ? `${fmt(row.mindfulMinutes)} mindful minutes` : ""}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex-1 text-muted">No check-in {isToday ? "yet today" : "on this day"}.</p>
                  {isToday && (
                    <ButtonLink to="/mind?checkin=1" variant="secondary" size="sm">
                      How are you feeling?
                    </ButtonLink>
                  )}
                </div>
              )}
            </div>
          </Section>

          <Section title="For you" action={<Link to="/coach" className="text-sm font-bold text-pandan-text hover:underline">See all</Link>}>
            <div className="hairline -mt-3">
              {insights.data ? insights.data.insights.slice(0, 3).map((i) => <InsightCard key={i.id} insight={i} compact />) : <Skeleton className="mt-3 h-32" />}
            </div>
          </Section>
        </div>
      </div>

      <DailyLogForm open={bodyOpen} onClose={() => setBodyOpen(false)} day={day} log={row ? { steps: row.steps, waterMl: row.waterMl, sleepHours: row.sleepHours, sleepQuality: row.sleepQuality, weightKg: row.weightKg } : null} />
    </div>
  );
}

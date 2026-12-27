import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Download, FileJson } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { addDays, formatDay, parseDay, toDay, todayLocal } from "../lib/dates.js";
import { fmt, fmtHours, round } from "../lib/format.js";
import { toDisplayWeight, toDisplayWater, weightUnit, waterUnit, isImperial } from "../lib/units.js";
import { PageHeader, Section, Stat, Skeleton, ErrorNote } from "../components/ui/Section.jsx";
import { Segmented } from "../components/ui/Choice.jsx";
import { TimeChart } from "../components/charts/TimeChart.jsx";
import { MOOD_LABELS } from "../components/ui/MoodFace.jsx";

const RANGES = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
];
const METRICS = ["calories", "protein", "activeMinutes", "caloriesBurned", "steps", "waterMl", "sleepHours", "mood", "stress", "weightKg"];

/** For a year of data, show one bar per week (the average day of that week). */
function toWeeks(rows, weekStartsOn) {
  const weeks = new Map();
  for (const r of rows) {
    const d = parseDay(r.day);
    d.setDate(d.getDate() - ((d.getDay() - weekStartsOn + 7) % 7));
    const key = toDay(d);
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(r);
  }
  return [...weeks.entries()].map(([day, list]) => {
    const out = { day, weekly: true };
    for (const m of METRICS) {
      const vals = list.map((r) => r[m]).filter((v) => typeof v === "number" && !(["calories", "protein"].includes(m) && v === 0));
      out[m] = vals.length ? round(vals.reduce((a, b) => a + b, 0) / vals.length, 1) : null;
    }
    return out;
  });
}

function toCsv(rows, units) {
  const head = ["date", "calories_kcal", "protein_g", "carbs_g", "fat_g", "burned_kcal", "active_min", "workouts", "steps", `water_${waterUnit(units).replace(" ", "")}`, "sleep_h", "mood_1to5", "stress_1to5", `weight_${weightUnit(units)}`];
  const val = (v) => (v === null || v === undefined ? "" : v);
  const lines = rows.map((r) =>
    [r.day, r.calories, r.protein, r.carbs, r.fat, r.caloriesBurned, r.activeMinutes, r.workouts, r.steps, toDisplayWater(r.waterMl, units), r.sleepHours, r.mood, r.stress, toDisplayWeight(r.weightKg, units)].map(val).join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

export default function Progress() {
  const { user, units } = useAuth();
  const [range, setRange] = useState("30");
  const today = todayLocal();
  const from = addDays(today, -(Number(range) - 1));
  const trends = useApi(`/stats/trends?from=${from}&to=${today}`);
  const t = user.targets ?? {};
  const weekly = range === "365";

  const rows = useMemo(() => {
    const raw = trends.data?.rows ?? [];
    const base = weekly ? toWeeks(raw, user.preferences?.weekStartsOn ?? 1) : raw;
    return base.map((r) => ({ ...r, weight: toDisplayWeight(r.weightKg, units), water: toDisplayWater(r.waterMl, units) }));
  }, [trends.data, weekly, units, user.preferences?.weekStartsOn]);

  const a = trends.data?.averages;
  const weights = (trends.data?.rows ?? []).filter((r) => typeof r.weightKg === "number");
  const change = weights.length >= 2 ? weights[weights.length - 1].weightKg - weights[0].weightKg : null;
  const labelFor = weekly ? (r) => `Week of ${formatDay(r.day, { day: "numeric", month: "short" })}` : undefined;
  const rangeLabel = `Last ${RANGES.find((r) => r.value === range).label}`;
  const per = weekly ? "Weekly averages per day" : rangeLabel;

  // Weight axis starts a little below the lowest value (or the target), not at zero.
  const targetWeight = user.profile?.targetWeightKg ? toDisplayWeight(user.profile.targetWeightKg, units) : null;
  const weightValues = weights.map((w) => toDisplayWeight(w.weightKg, units));
  const weightMin = weightValues.length ? Math.floor(Math.min(...weightValues, targetWeight ?? Infinity)) - (isImperial(units) ? 4 : 2) : undefined;

  const downloadCsv = () => {
    const blob = new Blob([toCsv(trends.data?.rows ?? [], units)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: `hale-${from}-to-${today}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };

  const chart = (props) => (trends.data ? <TimeChart title="" rows={rows} labelFor={labelFor} loading={trends.loading} height={220} {...props} /> : <Skeleton className="h-56" />);

  return (
    <div>
      <PageHeader title="Progress" description="Your history and trends. Pick a time range; every chart and number below follows it." />

      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <Segmented label="Time range" value={range} onChange={setRange} options={RANGES} />
        <div className="flex gap-2">
          <button type="button" onClick={downloadCsv} disabled={!trends.data} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-sm font-bold text-ink hover:bg-sunken disabled:opacity-50">
            <Download aria-hidden className="size-4" /> Download CSV
          </button>
          <a href="/api/users/me/export" download className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-sm font-bold text-ink hover:bg-sunken">
            <FileJson aria-hidden className="size-4" /> Export all data
          </a>
        </div>
      </div>
      <ErrorNote error={trends.error} onRetry={trends.reload} />

      <Section title="Averages" description={`${rangeLabel}. Nutrition averages count only days with food logged.`}>
        {a ? (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Calories eaten" value={fmt(a.calories)} unit="kcal" />
            <Stat label="Active minutes" value={fmt(a.activeMinutes)} unit="a day" />
            <Stat label="Workouts" value={fmt(a.workoutsPerWeek, 1)} unit="a week" />
            <Stat label="Steps" value={fmt(a.steps)} />
            <Stat label="Sleep" value={a.sleepHours != null ? fmtHours(a.sleepHours) : "–"} />
            <Stat
              label="Weight change"
              value={change == null ? "–" : `${change > 0 ? "+" : change < 0 ? "−" : ""}${fmt(Math.abs(toDisplayWeight(change, units)), 1)}`}
              unit={change == null ? undefined : weightUnit(units)}
            />
          </div>
        ) : (
          <Skeleton className="h-20" />
        )}
      </Section>

      <div className="mt-12 grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <Section title="Weight" description={per}>
          {chart({
            series: [{ key: "weight", label: "Weight", colorVar: "--c-pandan", type: "line", unit: weightUnit(units), digits: 1, spanGaps: true, points: Number(range) <= 30 }],
            yMin: weightMin,
            reference: targetWeight != null ? [{ value: targetWeight, label: `Target ${fmt(targetWeight, 1)} ${weightUnit(units)}` }] : [],
          })}
        </Section>
        <Section title="Calories eaten" description={per}>
          {chart({
            series: [{ key: "calories", label: "Calories eaten", colorVar: "--c-turmeric", type: "bar", unit: "kcal" }],
            reference: [{ value: t.calories, label: `Target ${fmt(t.calories)} kcal` }],
          })}
        </Section>
        <Section title="Active minutes" description={per}>
          {chart({ series: [{ key: "activeMinutes", label: "Active minutes", colorVar: "--c-beet", type: "bar", unit: "min" }] })}
        </Section>
        <Section title="Steps" description={per}>
          {chart({
            series: [{ key: "steps", label: "Steps", colorVar: "--c-beet", type: "bar" }],
            reference: [{ value: t.steps, label: `Target ${fmt(t.steps)}` }],
          })}
        </Section>
        <Section title="Sleep" description={per}>
          {chart({
            series: [{ key: "sleepHours", label: "Sleep", colorVar: "--c-pea", type: "bar", unit: "h", digits: 1 }],
            reference: [{ value: t.sleep ?? 8, label: `Target ${t.sleep ?? 8} h` }],
          })}
        </Section>
        <Section title="Water" description={per}>
          {chart({
            series: [{ key: "water", label: "Water", colorVar: "--c-water", type: "bar", unit: waterUnit(units) }],
            reference: [{ value: toDisplayWater(t.water, units), label: `Target ${fmt(toDisplayWater(t.water, units))} ${waterUnit(units)}` }],
          })}
        </Section>
        <Section title="Mood and stress" description="1 to 5" className="lg:col-span-2">
          {chart({
            series: [
              { key: "mood", label: "Mood", colorVar: "--c-pea", type: "line", digits: 1, spanGaps: true, points: Number(range) <= 30 },
              { key: "stress", label: "Stress", colorVar: "--c-beet", type: "line", digits: 1, spanGaps: true, points: Number(range) <= 30 },
            ],
            yMin: 1,
            yMax: 5,
            yStep: 1,
          })}
        </Section>
      </div>

      <Section className="mt-12" title="Day by day" description="Open any day to see or change what you logged.">
        {!trends.data ? (
          <Skeleton className="h-64" />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="num w-full min-w-[720px] text-left text-sm">
              <thead className="border-b-2 border-rule text-muted">
                <tr>
                  {["Day", "Eaten", "Burned", "Active", "Steps", "Water", "Sleep", "Mood", "Weight"].map((h, i) => (
                    <th key={h} scope="col" className={`px-3 py-2.5 font-bold ${i ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...trends.data.rows].reverse().map((r) => (
                  <tr key={r.day} className="border-t border-line hover:bg-sunken">
                    <th scope="row" className="px-3 py-2 font-normal">
                      <Link to={r.day === today ? "/dashboard" : `/dashboard?day=${r.day}`} className="font-bold text-ink hover:underline">
                        {formatDay(r.day, { weekday: "short", day: "numeric", month: "short" })}
                      </Link>
                    </th>
                    <td className="px-3 py-2 text-right">{r.mealEntries ? `${fmt(r.calories)} kcal` : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.caloriesBurned ? `${fmt(r.caloriesBurned)} kcal` : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.activeMinutes ? `${fmt(r.activeMinutes)} min` : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.steps != null ? fmt(r.steps) : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.waterMl != null ? `${fmt(toDisplayWater(r.waterMl, units))} ${waterUnit(units)}` : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.sleepHours != null ? fmtHours(r.sleepHours) : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.mood != null ? MOOD_LABELS[Math.round(r.mood)] : "–"}</td>
                    <td className="px-3 py-2 text-right">{r.weightKg != null ? `${fmt(toDisplayWeight(r.weightKg, units), 1)} ${weightUnit(units)}` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}

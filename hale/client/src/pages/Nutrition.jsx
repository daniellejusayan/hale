import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Plus, Pencil, Trash2, Copy, Star, SlidersHorizontal, UtensilsCrossed } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { del, post } from "../lib/api.js";
import { emitDataChanged } from "../lib/events.js";
import { addDays, isValidDay, relativeDay, todayLocal } from "../lib/dates.js";
import { fmt } from "../lib/format.js";
import { MEAL_LABELS } from "../lib/nutrition.js";
import { PageHeader, Section, ErrorNote, Skeleton, EmptyState } from "../components/ui/Section.jsx";
import { Meter } from "../components/ui/Meter.jsx";
import { Button } from "../components/ui/Button.jsx";
import { DayNav } from "../components/ui/DayNav.jsx";
import { ConfirmDialog } from "../components/ui/Modal.jsx";
import { TimeChart } from "../components/charts/TimeChart.jsx";
import { AddFoodModal, EntryEditModal, CustomFoodModal } from "../components/forms/FoodForms.jsx";
import { TargetsModal } from "../components/forms/TargetsModal.jsx";

const MICROS = [
  { key: "potassium", label: "Potassium", unit: "mg", dv: 4700 },
  { key: "calcium", label: "Calcium", unit: "mg", dv: 1300 },
  { key: "iron", label: "Iron", unit: "mg", dv: 18 },
  { key: "vitaminC", label: "Vitamin C", unit: "mg", dv: 90 },
];

export default function Nutrition() {
  const { user } = useAuth();
  const toast = useToast();
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const day = isValidDay(params.get("day")) && params.get("day") <= todayLocal() ? params.get("day") : todayLocal();
  const [adding, setAdding] = useState(null); // meal type or "auto"
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [editingFood, setEditingFood] = useState(null);
  const [deletingFood, setDeletingFood] = useState(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const summary = useApi(`/stats/summary?day=${day}`);
  const meals = useApi(`/meals?day=${day}`);
  const trends = useApi(`/stats/trends?from=${addDays(todayLocal(), -13)}&to=${todayLocal()}`);
  const myFoods = useApi("/foods?category=My%20foods&limit=100");

  useEffect(() => {
    if (params.get("add")) setAdding("auto");
    if (params.get("targets")) setTargetsOpen(true);
  }, [params]);

  const setDay = (d) => {
    const next = new URLSearchParams(params);
    if (d === todayLocal()) next.delete("day");
    else next.set("day", d);
    setParams(next, { replace: true });
  };
  const closeAdd = () => {
    setAdding(null);
    if (params.get("add")) {
      const next = new URLSearchParams(params);
      next.delete("add");
      setParams(next, { replace: true });
    }
  };

  const copyYesterday = async (mealType) => {
    try {
      const created = await post("/meals/copy", { fromDay: addDays(day, -1), toDay: day, mealType });
      if (!created.length) toast.info(`Nothing was logged for ${MEAL_LABELS[mealType].toLowerCase()} the day before.`);
      else toast.success(`${created.length} item${created.length === 1 ? "" : "s"} copied to ${MEAL_LABELS[mealType].toLowerCase()}.`, { title: "Copied" });
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async (path, done, message) => {
    setBusy(true);
    try {
      await del(path);
      toast.success(message);
      emitDataChanged();
      done();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const row = summary.data?.today;
  const t = summary.data?.targets ?? user.targets ?? {};
  const left = row ? t.calories - (row.calories ?? 0) : 0;
  const groups = Object.keys(MEAL_LABELS).map((type) => {
    const items = (meals.data ?? []).filter((m) => m.mealType === type);
    return { type, items, kcal: items.reduce((a, m) => a + (m.nutrients?.calories ?? 0), 0) };
  });

  return (
    <div>
      <PageHeader
        title="Nutrition"
        description="Everything you eat adds up here. Pick from the list, save your own foods, or type in any meal."
        action={
          <>
            <DayNav day={day} onChange={setDay} />
            <Button onClick={() => setAdding("auto")}>
              <Plus aria-hidden className="size-4" /> Add food
            </Button>
          </>
        }
      />
      <ErrorNote error={summary.error} onRetry={summary.reload} />

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1fr_1.25fr]">
        <div className="flex min-w-0 flex-col gap-12">
          <Section
            title={`${relativeDay(day)}'s totals`}
            action={
              <Button variant="ghost" size="sm" onClick={() => setTargetsOpen(true)}>
                <SlidersHorizontal aria-hidden className="size-4" /> Targets
              </Button>
            }
          >
            {row ? (
              <>
                <p className="text-sm text-muted">{left >= 0 ? "Calories left" : "Over your target by"}</p>
                <p className="text-[2.6rem] leading-none font-bold text-ink">
                  {fmt(Math.abs(left))}
                  <span className="ml-1 text-lg font-normal text-muted">kcal</span>
                </p>
                <p className="mt-1 text-sm text-muted">{t.mode === "custom" ? "Your own targets" : "Targets calculated from your profile"}</p>
                <div className="hairline mt-4 border-t-4 border-rule">
                  <Meter label="Calories" value={row.calories ?? 0} target={t.calories} unit="kcal" domain="nutrition" />
                  <Meter label="Protein" value={row.protein ?? 0} target={t.protein} unit="g" domain="nutrition" showPercent />
                  <Meter label="Carbs" value={row.carbs ?? 0} target={t.carbs} unit="g" domain="nutrition" showPercent />
                  <Meter label="Fat" value={row.fat ?? 0} target={t.fat} unit="g" domain="nutrition" showPercent />
                  <Meter label="Fiber" value={row.fiber ?? 0} target={t.fiber} unit="g" domain="nutrition" showPercent />
                  <Meter label="Sodium" value={row.sodium ?? 0} target={t.sodium || 2300} unit="mg" domain="nutrition" limit sublabel="limit" />
                  <div className="flex items-baseline justify-between py-2.5 text-[15px]">
                    <span className="text-ink">Sugar</span>
                    <span className="num font-bold text-ink">
                      {fmt(row.sugar ?? 0, 1)} <span className="font-normal text-muted">g</span>
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <Skeleton className="h-72" />
            )}
          </Section>

          <Section title="Vitamins and minerals" description="Share of the daily value used on nutrition labels.">
            {row ? (
              <div className="hairline">
                {MICROS.map((m) => (
                  <Meter key={m.key} label={m.label} value={row[m.key] ?? 0} target={m.dv} unit={m.unit} domain="nutrition" showPercent digits={m.key === "iron" ? 1 : 0} size="sm" />
                ))}
              </div>
            ) : (
              <Skeleton className="h-40" />
            )}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-12">
          <Section title="Meals" description={row ? `${fmt(row.calories ?? 0)} kcal from ${row.mealEntries} item${row.mealEntries === 1 ? "" : "s"}` : undefined}>
            <ErrorNote error={meals.error} onRetry={meals.reload} />
            <div className={`flex flex-col gap-7 transition-opacity ${meals.loading ? "opacity-60" : ""}`}>
              {groups.map((g) => (
                <div key={g.type}>
                  <div className="flex items-center justify-between gap-3 border-b-2 border-rule pb-1.5">
                    <h3 className="text-lg font-bold">
                      {MEAL_LABELS[g.type]} {g.kcal > 0 && <span className="ml-1 font-sans text-base font-normal text-muted">{fmt(g.kcal)} kcal</span>}
                    </h3>
                    <div className="flex gap-1">
                      {g.items.length === 0 && (
                        <Button variant="ghost" size="sm" onClick={() => copyYesterday(g.type)} title="Copy the same meal from the day before">
                          <Copy aria-hidden className="size-4" /> <span className="hidden sm:inline">Same as yesterday</span>
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setAdding(g.type)} aria-label={`Add food to ${MEAL_LABELS[g.type].toLowerCase()}`}>
                        <Plus aria-hidden className="size-4" /> Add
                      </Button>
                    </div>
                  </div>
                  {g.items.length === 0 ? (
                    <p className="py-3 text-sm text-muted">Nothing logged.</p>
                  ) : (
                    <ul className="hairline">
                      {g.items.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-bold text-ink">{m.name}</p>
                            <p className="truncate text-sm text-muted">
                              {m.servings !== 1 ? (m.servingLabel ? `${fmt(m.servings, 2)} servings of ${m.servingLabel}` : `${fmt(m.servings, 2)} servings`) : m.servingLabel || (m.source === "manual" ? "Quick add" : "1 serving")}, {fmt(m.nutrients.protein, 1)} g protein{m.source === "estimate" && ", AI estimate"}
                            </p>
                          </div>
                          <p className="num shrink-0 font-bold text-ink">{fmt(m.nutrients.calories)} kcal</p>
                          <div className="flex shrink-0">
                            <button type="button" onClick={() => setEditing(m)} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={`Edit ${m.name}`}>
                              <Pencil className="size-4" />
                            </button>
                            <button type="button" onClick={() => setDeleting(m)} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${m.name}`}>
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </Section>

          <Section title="Last 14 days" description="Calories eaten against your target.">
            {trends.data ? (
              <TimeChart
                title=""
                rows={trends.data.rows}
                series={[{ key: "calories", label: "Calories eaten", colorVar: "--c-turmeric", type: "bar", unit: "kcal" }]}
                reference={[{ value: t.calories, label: `Target ${fmt(t.calories)} kcal` }]}
                height={220}
                loading={trends.loading}
              />
            ) : (
              <Skeleton className="h-56" />
            )}
          </Section>

          <Section title="My foods" description="Foods you saved for quick logging.">
            {!myFoods.data ? (
              <Skeleton className="h-24" />
            ) : myFoods.data.results.length === 0 ? (
              <EmptyState icon={UtensilsCrossed} title="No saved foods yet" action={<Button variant="secondary" onClick={() => setAdding("auto")}>Create a food</Button>}>
                Save a home recipe or a snack you eat often. It will show up first when you search.
              </EmptyState>
            ) : (
              <ul className="hairline">
                {myFoods.data.results.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate font-bold text-ink">
                        {f.favorite && <Star aria-label="Favourite" className="size-3.5 fill-turmeric text-turmeric" />}
                        {f.name}
                      </p>
                      <p className="truncate text-sm text-muted">
                        {[f.brand, f.serving?.label || `${f.serving?.amount} ${f.serving?.unit}`].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <p className="num shrink-0 font-bold text-ink">{fmt(f.nutrients.calories)} kcal</p>
                    <button type="button" onClick={() => setEditingFood(f)} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label={`Edit ${f.name}`}>
                      <Pencil className="size-4" />
                    </button>
                    <button type="button" onClick={() => setDeletingFood(f)} className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${f.name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>

      <AddFoodModal open={Boolean(adding)} onClose={closeAdd} day={day} categories={meta?.foodCategories} initialMeal={adding && adding !== "auto" ? adding : undefined} />
      <EntryEditModal entry={editing} onClose={() => setEditing(null)} />
      <CustomFoodModal food={editingFood} onClose={() => setEditingFood(null)} />
      <TargetsModal
        open={targetsOpen}
        onClose={() => {
          setTargetsOpen(false);
          if (params.get("targets")) {
            const next = new URLSearchParams(params);
            next.delete("targets");
            setParams(next, { replace: true });
          }
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        busy={busy}
        title="Remove this food?"
        message={deleting ? `${deleting.name} (${fmt(deleting.nutrients.calories)} kcal) will be removed from ${MEAL_LABELS[deleting.mealType].toLowerCase()}.` : ""}
        confirmLabel="Remove"
        onConfirm={() => remove(`/meals/${deleting.id}`, () => setDeleting(null), "Removed from your log")}
      />
      <ConfirmDialog
        open={Boolean(deletingFood)}
        onClose={() => setDeletingFood(null)}
        busy={busy}
        title="Delete this saved food?"
        message={deletingFood ? `${deletingFood.name} will be removed from My foods. Meals you already logged stay as they are.` : ""}
        confirmLabel="Delete food"
        onConfirm={() => remove(`/foods/custom/${deletingFood.id}`, () => setDeletingFood(null), "Food deleted")}
      />
    </div>
  );
}

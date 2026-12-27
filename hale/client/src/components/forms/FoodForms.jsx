import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronLeft, Minus, Plus, Star, LoaderCircle, Sparkles } from "lucide-react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { Field, Input, NumberInput, Select, Textarea } from "../ui/Field.jsx";
import { get, post, patch } from "../../lib/api.js";
import { emitDataChanged } from "../../lib/events.js";
import { fmt } from "../../lib/format.js";
import { MEAL_LABELS, NUTRIENT_KEYS, cleanNutrients, emptyNutrients, scaleNutrients } from "../../lib/nutrition.js";
import { useToast } from "../../context/ToastContext.jsx";
import { useMeta } from "../../hooks/useMeta.js";

const MAIN = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
];
const MORE = [
  { key: "fiber", label: "Fiber", unit: "g" },
  { key: "sugar", label: "Sugar", unit: "g" },
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "potassium", label: "Potassium", unit: "mg" },
  { key: "calcium", label: "Calcium", unit: "mg" },
  { key: "iron", label: "Iron", unit: "mg" },
  { key: "vitaminC", label: "Vitamin C", unit: "mg" },
];

export function defaultMealType(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h < 10.5) return "breakfast";
  if (h < 14.5) return "lunch";
  if (h < 17) return "snack";
  if (h < 21.5) return "dinner";
  return "snack";
}

/** Inputs for every nutrient. Calories always visible; the rest behind "More nutrients". */
export function NutrientFields({ values, onChange, errors = {}, prefix = "nutrients", startOpen = false }) {
  const [more, setMore] = useState(startOpen);
  const field = (n) => (
    <Field key={n.key} label={n.label} error={errors[`${prefix}.${n.key}`]}>
      {(p) => <NumberInput {...p} min={0} suffix={n.unit} value={values[n.key] ?? ""} onChange={(v) => onChange({ ...values, [n.key]: v })} required={n.key === "calories"} />}
    </Field>
  );
  return (
    <div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{MAIN.map(field)}</div>
      {more ? (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{MORE.map(field)}</div>
      ) : (
        <button type="button" onClick={() => setMore(true)} className="mt-3 text-sm font-bold text-pandan-text hover:underline">
          More nutrients (fiber, sugar, sodium, vitamins and minerals)
        </button>
      )}
    </div>
  );
}

function MealSelect({ value, onChange }) {
  return (
    <Field label="Meal">
      {(p) => (
        <Select {...p} value={value} onChange={(e) => onChange(e.target.value)}>
          {Object.entries(MEAL_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

function Tabs({ value, onChange, tabs }) {
  return (
    <div role="tablist" aria-label="Ways to add food" className="mb-5 flex gap-1 rounded-xl bg-sunken p-1">
      {tabs.map((t) => (
        <button key={t.value} role="tab" type="button" aria-selected={value === t.value} onClick={() => onChange(t.value)} className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors ${value === t.value ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Serving size + meal + (editable) nutrients for a food picked from the list. */
function FoodDetail({ food, mealType, setMealType, onBack, onAdd, busy }) {
  const [servings, setServings] = useState("1");
  const [edit, setEdit] = useState(false);
  const scaled = useMemo(() => scaleNutrients(food.nutrients, Number(servings) || 0), [food, servings]);
  const [values, setValues] = useState(scaled);
  useEffect(() => {
    if (!edit) setValues(scaled);
  }, [scaled, edit]);

  const step = (d) => setServings((s) => String(Math.max(0.25, Math.round(((Number(s) || 0) + d) * 4) / 4)));

  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 self-start text-sm font-bold text-muted hover:text-ink">
        <ChevronLeft aria-hidden className="size-4" /> Back to results
      </button>
      <div>
        <p className="text-xl font-bold text-ink">{food.name}</p>
        <p className="text-sm text-muted">
          {food.serving?.label || `${food.serving?.amount} ${food.serving?.unit}`} = {fmt(food.nutrients.calories)} kcal
          {food.estimate && ". Restaurant portions vary, so adjust if yours was bigger or smaller."}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold text-ink">Servings</legend>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => step(-0.5)} className="inline-flex size-10 items-center justify-center rounded-[10px] border border-line-strong hover:bg-sunken" aria-label="Half a serving less">
              <Minus className="size-4" />
            </button>
            <Input aria-label="Number of servings" type="number" min={0.05} max={50} step="any" className="w-24 text-center" value={servings} onChange={(e) => setServings(e.target.value)} />
            <button type="button" onClick={() => step(0.5)} className="inline-flex size-10 items-center justify-center rounded-[10px] border border-line-strong hover:bg-sunken" aria-label="Half a serving more">
              <Plus className="size-4" />
            </button>
          </div>
        </fieldset>
        <MealSelect value={mealType} onChange={setMealType} />
      </div>

      {edit ? (
        <NutrientFields values={values} onChange={setValues} startOpen />
      ) : (
        <div className="rounded-xl bg-sunken p-4">
          <dl className="grid grid-cols-4 gap-3">
            {MAIN.map((n) => (
              <div key={n.key}>
                <dt className="text-sm text-muted">{n.label}</dt>
                <dd className="font-bold text-ink">
                  {fmt(values[n.key], 1)} <span className="font-normal text-muted">{n.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={() => setEdit(true)} className="mt-3 text-sm font-bold text-pandan-text hover:underline">
            Adjust the numbers
          </button>
        </div>
      )}

      <Button
        size="lg"
        loading={busy}
        disabled={!(Number(servings) > 0)}
        onClick={() =>
          onAdd({
            name: food.name,
            source: food.source,
            foodId: food.id,
            servings: Number(servings),
            servingLabel: food.serving?.label || `${food.serving?.amount} ${food.serving?.unit}`,
            nutrients: cleanNutrients(values),
          })
        }
      >
        Add to {MEAL_LABELS[mealType].toLowerCase()}
      </Button>
    </div>
  );
}

function FoodSearch({ categories, onPick, canEstimate = false, onDescribe }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    const controller = new AbortController();
    timer.current = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (category) params.set("category", category);
      params.set("limit", "40");
      get(`/foods?${params}`, { signal: controller.signal })
        .then((d) => setResults(d.results))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 220);
    return () => {
      clearTimeout(timer.current);
      controller.abort();
    };
  }, [q, category]);

  const chips = ["", "My foods", ...(categories ?? [])];
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input data-autofocus aria-label="Search foods" placeholder="Search: banana, pad thai, adobo…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        {loading && <LoaderCircle aria-hidden className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted" />}
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Category">
        {chips.map((c) => (
          <button key={c || "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full border px-3 py-1 text-sm font-bold ${category === c ? "border-turmeric bg-turmeric-soft text-turmeric-text" : "border-line-strong text-ink-2 hover:border-ink/40"}`}>
            {c || "All"}
          </button>
        ))}
      </div>
      {results && results.length === 0 ? (
        canEstimate && q.trim() ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-muted">“{q.trim()}” isn't in the food list yet. Describe it and Hale will estimate the nutrition.</p>
            <Button variant="secondary" onClick={() => onDescribe?.(q.trim())}>
              <Sparkles aria-hidden className="size-4" />
              Describe “{q.trim().slice(0, 40)}” instead
            </Button>
          </div>
        ) : (
          <p className="py-6 text-center text-muted">No foods match. Try another word, or use Quick add to type it in.</p>
        )
      ) : (
        <ul className="hairline max-h-[46dvh] overflow-y-auto rounded-xl border border-line">
          {(results ?? []).map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => onPick(f)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken focus:bg-sunken focus:outline-none">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-bold text-ink">
                    {f.favorite && <Star aria-label="Favourite" className="size-3.5 fill-turmeric text-turmeric" />}
                    <span className="truncate">{f.name}</span>
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {f.source === "custom" ? "My food" : f.category}, {f.serving?.label || `${f.serving?.amount} ${f.serving?.unit}`}
                  </span>
                </span>
                <span className="num shrink-0 text-right">
                  <span className="block font-bold text-ink">{fmt(f.nutrients.calories)} kcal</span>
                  <span className="block text-xs text-muted">{fmt(f.nutrients.protein)} g protein</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const toFormNutrients = (n) => ({ ...emptyNutrients(), ...Object.fromEntries(Object.entries(n).map(([k, v]) => [k, String(v)])) });

/**
 * Describe a meal in your own words (any cuisine) → AI estimate per item → check, edit, add.
 * Nothing is saved until the user presses Add.
 */
function DescribeMeal({ day, mealType, setMealType, onDone, initialText = "" }) {
  const toast = useToast();
  const [text, setText] = useState(initialText);
  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const estimate = async (e) => {
    e.preventDefault();
    if (text.trim().length < 2) return setError("Describe what you ate, like “2 chapati and a bowl of dal”.");
    setEstimating(true);
    setError("");
    try {
      const r = await post("/meals/estimate", { description: text.trim() });
      setResult({ note: r.note, items: r.items.map((it, i) => ({ ...it, key: i, include: true, nutrients: toFormNutrients(it.nutrients) })) });
    } catch (err) {
      setResult(null);
      setError(err.fields?.description || err.message);
    } finally {
      setEstimating(false);
    }
  };

  const update = (key, patch) => setResult((r) => ({ ...r, items: r.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) }));
  const chosen = (result?.items ?? []).filter((it) => it.include && it.name.trim() && it.nutrients.calories !== "");
  const total = chosen.reduce((s, it) => s + (Number(it.nutrients.calories) || 0), 0);

  const addAll = async () => {
    setSaving(true);
    try {
      for (const it of chosen) {
        await post("/meals", { day, mealType, name: it.name.trim().slice(0, 100), source: "estimate", servings: 1, servingLabel: it.servingLabel.slice(0, 60), nutrients: cleanNutrients(it.nutrients) });
      }
      toast.success(`${chosen.length} ${chosen.length === 1 ? "item" : "items"}, ${fmt(total)} kcal`, { title: `Added to ${MEAL_LABELS[mealType].toLowerCase()}` });
      emitDataChanged();
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={estimate} className="flex flex-col gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field label="What did you eat?" error={error} hint="Any dish from any country. Add amounts if you know them.">
            {(p) => <Textarea {...p} data-autofocus maxLength={500} rows={3} placeholder="2 chapati, a bowl of dal and a glass of lassi" value={text} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <MealSelect value={mealType} onChange={setMealType} />
        </div>
        <p className="text-sm text-muted">Your description is sent to the AI service to estimate the nutrition (your name and email are not). The numbers are estimates, so check them before adding.</p>
        <Button type="submit" variant={result ? "secondary" : "primary"} loading={estimating} className="self-start">
          <Sparkles aria-hidden className="size-4" />
          {result ? "Estimate again" : "Estimate nutrition"}
        </Button>
      </form>

      {result && (
        <section aria-label="Estimated items" className="flex flex-col gap-4 border-t border-line pt-5">
          {result.note && <p className="rounded-xl bg-sunken p-3 text-sm text-ink-2">{result.note}</p>}
          {result.items.map((it) => (
            <div key={it.key} className={`rounded-xl border p-4 ${it.include ? "border-line-strong" : "border-line opacity-60"}`}>
              <div className="mb-3 flex items-start gap-3">
                <input type="checkbox" aria-label={`Include ${it.name}`} checked={it.include} onChange={(e) => update(it.key, { include: e.target.checked })} className="mt-3 size-4 accent-[var(--c-pandan)]" />
                <div className="grid flex-1 gap-3 sm:grid-cols-[2fr_1fr]">
                  <Field label="Food">{(p) => <Input {...p} maxLength={100} value={it.name} onChange={(e) => update(it.key, { name: e.target.value })} />}</Field>
                  <Field label="Amount">{(p) => <Input {...p} maxLength={60} value={it.servingLabel} onChange={(e) => update(it.key, { servingLabel: e.target.value })} />}</Field>
                </div>
              </div>
              {it.include && <NutrientFields values={it.nutrients} onChange={(n) => update(it.key, { nutrients: n })} prefix={`item${it.key}`} />}
            </div>
          ))}
          <Button size="lg" onClick={addAll} loading={saving} disabled={!chosen.length}>
            Add {chosen.length} {chosen.length === 1 ? "item" : "items"} ({fmt(total)} kcal) to {MEAL_LABELS[mealType].toLowerCase()}
          </Button>
        </section>
      )}
    </div>
  );
}

/** Add food: search the list, quick-add by hand, or create a reusable food. */
export function AddFoodModal({ open, onClose, day, categories, initialMeal }) {
  const toast = useToast();
  const meta = useMeta();
  const canEstimate = Boolean(meta?.features?.mealEstimate);
  const [tab, setTab] = useState("search");
  const [describeSeed, setDescribeSeed] = useState("");
  const [picked, setPicked] = useState(null);
  const [mealType, setMealType] = useState(initialMeal || defaultMealType());
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState({ name: "", nutrients: emptyNutrients() });
  const [custom, setCustom] = useState({ name: "", brand: "", amount: "1", unit: "serving", label: "", nutrients: emptyNutrients(), logNow: true, servings: "1" });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setTab("search");
      setDescribeSeed("");
      setPicked(null);
      setErrors({});
      setMealType(initialMeal || defaultMealType());
    }
  }, [open, initialMeal]);

  const log = async (entry) => {
    setBusy(true);
    setErrors({});
    try {
      await post("/meals", { day, mealType, ...entry });
      toast.success(`${entry.name}, ${fmt(entry.nutrients.calories)} kcal`, { title: `Added to ${MEAL_LABELS[mealType].toLowerCase()}` });
      emitDataChanged();
      onClose();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitQuick = (e) => {
    e.preventDefault();
    if (!quick.name.trim()) return setErrors({ name: "Give it a name, like “Lunch at the canteen”." });
    if (quick.nutrients.calories === "") return setErrors({ "nutrients.calories": "Enter the calories (your best guess is fine)." });
    log({ name: quick.name.trim(), source: "manual", servings: 1, nutrients: cleanNutrients(quick.nutrients) });
  };

  const submitCustom = async (e) => {
    e.preventDefault();
    if (!custom.name.trim()) return setErrors({ name: "Enter a name" });
    if (custom.nutrients.calories === "") return setErrors({ "nutrients.calories": "Enter the calories per serving" });
    setBusy(true);
    setErrors({});
    try {
      const food = await post("/foods/custom", {
        name: custom.name.trim(),
        brand: custom.brand.trim(),
        serving: { amount: Number(custom.amount) || 1, unit: custom.unit.trim() || "serving", label: custom.label.trim() || `${custom.amount} ${custom.unit}` },
        nutrients: cleanNutrients(custom.nutrients),
      });
      toast.success(`${food.name} is saved in My foods.`, { title: "Food saved" });
      if (custom.logNow) {
        const servings = Number(custom.servings) || 1;
        await log({ name: food.name, source: "custom", foodId: food.id, servings, servingLabel: food.serving.label, nutrients: scaleNutrients(food.nutrients, servings) });
      } else {
        emitDataChanged();
        onClose();
      }
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Add food" description={picked ? undefined : canEstimate ? "Search the food list, describe a meal in your own words, type it in yourself, or save a food you eat often." : "Search the food list, type in a meal yourself, or save a food you eat often."}>
      {picked ? (
        <FoodDetail food={picked} mealType={mealType} setMealType={setMealType} onBack={() => setPicked(null)} onAdd={log} busy={busy} />
      ) : (
        <>
          <Tabs
            value={tab}
            onChange={(t) => {
              setTab(t);
              setErrors({});
            }}
            tabs={[
              { value: "search", label: "Search" },
              ...(canEstimate ? [{ value: "describe", label: "Describe" }] : []),
              { value: "quick", label: "Quick add" },
              { value: "custom", label: "Create food" },
            ]}
          />
          {tab === "search" && (
            <FoodSearch
              categories={categories}
              onPick={setPicked}
              canEstimate={canEstimate}
              onDescribe={(q) => {
                setDescribeSeed(q);
                setTab("describe");
              }}
            />
          )}
          {tab === "describe" && <DescribeMeal key={describeSeed} day={day} mealType={mealType} setMealType={setMealType} onDone={onClose} initialText={describeSeed} />}

          {tab === "quick" && (
            <form onSubmit={submitQuick} className="flex flex-col gap-5" noValidate>
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <Field label="What did you eat?" error={errors.name}>
                  {(p) => <Input {...p} data-autofocus maxLength={100} placeholder="Chicken rice from the market" value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} />}
                </Field>
                <MealSelect value={mealType} onChange={setMealType} />
              </div>
              <NutrientFields values={quick.nutrients} onChange={(n) => setQuick({ ...quick, nutrients: n })} errors={errors} />
              <Button type="submit" size="lg" loading={busy}>
                Add to {MEAL_LABELS[mealType].toLowerCase()}
              </Button>
            </form>
          )}

          {tab === "custom" && (
            <form onSubmit={submitCustom} className="flex flex-col gap-5" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Food name" error={errors.name}>
                  {(p) => <Input {...p} data-autofocus maxLength={80} placeholder="Mom's chicken soup" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />}
                </Field>
                <Field label="Brand" optional>
                  {(p) => <Input {...p} maxLength={60} value={custom.brand} onChange={(e) => setCustom({ ...custom, brand: e.target.value })} />}
                </Field>
              </div>
              <fieldset>
                <legend className="mb-1.5 text-sm font-bold text-ink">One serving is</legend>
                <div className="grid grid-cols-[6rem_8rem_1fr] gap-2">
                  <Input aria-label="Serving amount" type="number" min={0.01} step="any" value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} />
                  <Input aria-label="Serving unit" placeholder="g, cup, bowl" value={custom.unit} onChange={(e) => setCustom({ ...custom, unit: e.target.value })} />
                  <Input aria-label="Serving description" placeholder="Description (optional), e.g. 1 bowl (300 g)" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} />
                </div>
              </fieldset>
              <div>
                <p className="mb-2 text-sm font-bold text-ink">Nutrition per serving</p>
                <NutrientFields values={custom.nutrients} onChange={(n) => setCustom({ ...custom, nutrients: n })} errors={errors} />
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-sunken p-4">
                <label className="flex items-center gap-2 font-bold text-ink">
                  <input type="checkbox" className="size-4 accent-[var(--c-pandan)]" checked={custom.logNow} onChange={(e) => setCustom({ ...custom, logNow: e.target.checked })} />
                  Also add it to
                </label>
                <Select aria-label="Meal" className="w-36" value={mealType} onChange={(e) => setMealType(e.target.value)} disabled={!custom.logNow}>
                  {Object.entries(MEAL_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Input aria-label="Servings eaten" type="number" min={0.05} step="any" className="w-20" value={custom.servings} onChange={(e) => setCustom({ ...custom, servings: e.target.value })} disabled={!custom.logNow} />
                <span className="text-sm text-muted">servings</span>
              </div>
              <Button type="submit" size="lg" loading={busy}>
                Save food
              </Button>
            </form>
          )}
        </>
      )}
    </Modal>
  );
}

/** Edit a logged entry. Changing servings rescales the numbers; every number stays editable. */
export function EntryEditModal({ entry, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (entry) {
      setErrors({});
      setForm({ name: entry.name, mealType: entry.mealType, servings: String(entry.servings ?? 1), nutrients: Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, String(entry.nutrients?.[k] ?? 0)])) });
    }
  }, [entry]);

  if (!entry || !form) return null;
  const perServing = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, (entry.nutrients?.[k] ?? 0) / (entry.servings || 1)]));
  const changeServings = (v) => {
    const n = Number(v);
    setForm({ ...form, servings: v, nutrients: n > 0 ? Object.fromEntries(Object.entries(scaleNutrients(perServing, n)).map(([k, x]) => [k, String(x)])) : form.nutrients });
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await patch(`/meals/${entry.id}`, { name: form.name.trim(), mealType: form.mealType, servings: Number(form.servings) || 1, nutrients: cleanNutrients(form.nutrients) });
      toast.success(form.name, { title: "Entry updated" });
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
      open={Boolean(entry)}
      onClose={onClose}
      size="lg"
      title="Edit food"
      description={entry.servingLabel ? `One serving: ${entry.servingLabel}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="entry-form" loading={busy}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="entry-form" onSubmit={save} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Name" error={errors.name}>
            {(p) => <Input {...p} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <MealSelect value={form.mealType} onChange={(v) => setForm({ ...form, mealType: v })} />
          <Field label="Servings" error={errors.servings}>
            {(p) => <NumberInput {...p} min={0.05} max={50} value={form.servings} onChange={changeServings} />}
          </Field>
        </div>
        <NutrientFields values={form.nutrients} onChange={(n) => setForm({ ...form, nutrients: n })} errors={errors} startOpen />
      </form>
    </Modal>
  );
}

/** Edit one of "My foods". */
export function CustomFoodModal({ food, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (food) setForm({ name: food.name, brand: food.brand ?? "", amount: String(food.serving.amount), unit: food.serving.unit, label: food.serving.label ?? "", favorite: food.favorite, nutrients: Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, String(food.nutrients?.[k] ?? 0)])) });
  }, [food]);
  if (!food || !form) return null;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await patch(`/foods/custom/${food.id}`, {
        name: form.name.trim(),
        brand: form.brand.trim(),
        favorite: form.favorite,
        serving: { amount: Number(form.amount) || 1, unit: form.unit.trim() || "serving", label: form.label.trim() },
        nutrients: cleanNutrients(form.nutrients),
      });
      toast.success("Past log entries keep their original numbers.", { title: "Food updated" });
      emitDataChanged();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(food)}
      onClose={onClose}
      size="lg"
      title="Edit food"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="custom-food-form" loading={busy}>
            Save food
          </Button>
        </>
      }
    >
      <form id="custom-food-form" onSubmit={save} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Food name">{(p) => <Input {...p} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
          <Field label="Brand" optional>
            {(p) => <Input {...p} maxLength={60} value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />}
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold text-ink">One serving is</legend>
          <div className="grid grid-cols-[6rem_8rem_1fr] gap-2">
            <Input aria-label="Serving amount" type="number" min={0.01} step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Input aria-label="Serving unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <Input aria-label="Serving description" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </div>
        </fieldset>
        <NutrientFields values={form.nutrients} onChange={(n) => setForm({ ...form, nutrients: n })} startOpen />
        <label className="flex items-center gap-2 font-bold text-ink">
          <input type="checkbox" className="size-4 accent-[var(--c-pandan)]" checked={form.favorite} onChange={(e) => setForm({ ...form, favorite: e.target.checked })} />
          Favourite (shows first in search)
        </label>
      </form>
    </Modal>
  );
}

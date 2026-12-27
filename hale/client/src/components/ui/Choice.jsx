import { useId } from "react";
import { Check } from "lucide-react";

/** One-of-many choice shown as a row of buttons (radio group semantics). */
export function Segmented({ label, value, onChange, options, className = "", size = "md" }) {
  const name = useId();
  const pad = size === "sm" ? "px-3 py-1.5 text-sm" : "px-3.5 py-2 text-[15px]";
  return (
    <fieldset className={className}>
      {label && <legend className="mb-1.5 text-sm font-bold text-ink">{label}</legend>}
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-sunken p-1">
        {options.map((o) => {
          const checked = String(value) === String(o.value);
          return (
            <label key={o.value} className={`relative cursor-pointer rounded-lg ${pad} font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pandan ${checked ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}>
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Toggle chips for picking several things (tags, favourite activities, days). */
export function ChipGroup({ label, values = [], onChange, options, className = "", max }) {
  const toggle = (v) => {
    if (values.includes(v)) onChange(values.filter((x) => x !== v));
    else if (!max || values.length < max) onChange([...values, v]);
  };
  return (
    <fieldset className={className}>
      {label && <legend className="mb-1.5 text-sm font-bold text-ink">{label}</legend>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = values.includes(o.value);
          const Icon = o.icon;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold transition-colors ${on ? "border-pandan bg-pandan-soft text-pandan-text" : "border-line-strong bg-surface text-ink-2 hover:border-ink/40"}`}
            >
              {on ? <Check aria-hidden className="size-3.5" /> : Icon ? <Icon aria-hidden className="size-3.5" /> : null}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Switch({ checked, onChange, label, description, disabled }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="font-bold text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-pandan" : "bg-line-strong"}`}
      >
        <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

export const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

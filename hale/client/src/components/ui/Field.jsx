import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export const inputClass =
  "w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-muted/80 transition-colors hover:border-ink/35 focus:border-pandan focus:outline-none focus:ring-2 focus:ring-pandan/25 disabled:opacity-60 aria-[invalid=true]:border-danger";

/** Label + control + hint/error, wired up for screen readers. */
export function Field({ label, hint, error, children, className = "", optional = false, id: idProp }) {
  const auto = useId();
  const id = idProp || auto;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm font-bold text-ink">
          {label}
          {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
        </label>
      )}
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className = "", suffix, ...props }, ref) {
  if (!suffix) return <input ref={ref} className={`${inputClass} ${className}`} {...props} />;
  return (
    <div className="relative">
      <input ref={ref} className={`${inputClass} pr-14 ${className}`} {...props} />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">{suffix}</span>
    </div>
  );
});

export function NumberInput({ value, onChange, step = "any", min, max, ...props }) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      max={max}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      onWheel={(e) => e.currentTarget.blur()}
      {...props}
    />
  );
}

export function Select({ className = "", children, ...props }) {
  return (
    <select className={`${inputClass} appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9 ${className}`} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235e716a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${inputClass} min-h-24 resize-y ${className}`} {...props} />;
}

export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} className={`${inputClass} pr-11`} {...props} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-1 my-1 flex w-9 items-center justify-center rounded-md text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Server validation errors arrive as { "profile.weightKg": "message" }; this finds one. */
export const fieldError = (fields, ...keys) => {
  for (const k of keys) if (fields?.[k]) return fields[k];
  return undefined;
};

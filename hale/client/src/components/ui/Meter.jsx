import { TriangleAlert } from "lucide-react";
import { DOMAIN } from "../../lib/domains.js";
import { fmt } from "../../lib/format.js";

/**
 * One value against its own target: name, bar, figure.
 * `limit` meters (like sodium) warn with an icon and words when over, never colour alone.
 */
export function Meter({ label, value, target, unit = "", domain = "body", limit = false, digits = 0, showPercent = false, size = "md", sublabel }) {
  const v = Number(value) || 0;
  const pct = target > 0 ? (v / target) * 100 : 0;
  const over = limit && pct > 100;
  const width = Math.min(100, pct);
  const tone = DOMAIN[domain] ?? DOMAIN.body;
  const barH = size === "sm" ? "h-1.5" : "h-2";

  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[15px] text-ink">
          {label}
          {sublabel && <span className="ml-2 text-sm text-muted">{sublabel}</span>}
        </p>
        <p className="num shrink-0 text-[15px] text-ink">
          <span className="font-bold">{fmt(v, digits)}</span>
          {target ? <span className="text-muted"> / {fmt(target, digits)}</span> : null}
          {unit && <span className="text-muted"> {unit}</span>}
          {showPercent && target ? <span className="ml-2 inline-block w-11 text-right text-muted">{Math.round(pct)}%</span> : null}
        </p>
      </div>
      <div
        className={`mt-1.5 ${barH} overflow-hidden rounded-full ${tone.soft}`}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target || 100}
        aria-valuenow={Math.round(v)}
        aria-valuetext={`${fmt(v, digits)}${target ? ` of ${fmt(target, digits)}` : ""} ${unit}`}
      >
        <div className={`h-full rounded-full transition-[width] duration-500 ${over ? "bg-warn" : tone.bg}`} style={{ width: `${width}%` }} />
      </div>
      {over && (
        <p className="mt-1 flex items-center gap-1 text-sm text-warn">
          <TriangleAlert aria-hidden className="size-3.5" /> Over the limit by {fmt(v - target, digits)} {unit}
        </p>
      )}
    </div>
  );
}

/** Thin progress bar without labels (used inside goal rows). */
export function Bar({ value, domain = "body", label }) {
  const tone = DOMAIN[domain] ?? DOMAIN.body;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 overflow-hidden rounded-full ${tone.soft}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${tone.bg}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

import { fmt } from "../../lib/format.js";
import { DOMAIN } from "../../lib/domains.js";

/**
 * Horizontal bars, largest first, one hue. Built with plain HTML so every value
 * is printed at the bar's end and readable by screen readers without hovering.
 */
export function RankedBars({ items, domain = "fitness", unit = "", digits = 0, label }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const tone = DOMAIN[domain];
  return (
    <ul className="flex flex-col gap-2.5" aria-label={label}>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.key} className="grid grid-cols-[minmax(6.5rem,9rem)_1fr] items-center gap-3">
            <span className="flex min-w-0 items-center gap-2 text-[15px] text-ink">
              {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted" />}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="flex min-w-0 items-center gap-2">
              <span className={`h-3 rounded-r-[4px] ${tone.bg}`} style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, maxWidth: "calc(100% - 4.5rem)" }} />
              <span className="num shrink-0 text-sm font-bold text-ink">
                {fmt(item.value, digits)} <span className="font-normal text-muted">{unit}</span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

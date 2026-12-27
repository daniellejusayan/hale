import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, relativeDay, todayLocal } from "../../lib/dates.js";

/** ‹ Today › — move between days; can't go into the future. */
export function DayNav({ day, onChange }) {
  const today = todayLocal();
  const atToday = day >= today;
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line-strong bg-surface p-1">
      <button type="button" onClick={() => onChange(addDays(day, -1))} className="rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink" aria-label="Previous day">
        <ChevronLeft className="size-5" />
      </button>
      <label className="relative min-w-28 cursor-pointer text-center font-bold text-ink">
        <span aria-hidden>{relativeDay(day)}</span>
        <input
          type="date"
          value={day}
          max={today}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label={`Date: ${relativeDay(day)}`}
        />
      </label>
      <button type="button" onClick={() => onChange(addDays(day, 1))} disabled={atToday} className="rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent" aria-label="Next day">
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

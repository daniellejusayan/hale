import { useEffect, useMemo, useState } from "react";
import { Chart } from "react-chartjs-2";
import { color as chartColor } from "chart.js/helpers";
import { registerCharts, chartTheme } from "../../lib/chartSetup.js";
import { onThemeChange } from "../../lib/theme.js";
import { fmt } from "../../lib/format.js";
import { formatDay, shortDay } from "../../lib/dates.js";

registerCharts();

const compact = (v) => (Math.abs(v) >= 10000 ? `${fmt(v / 1000, 0)}K` : fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0));

/**
 * Bars or lines over days.
 *  series:    [{ key, label, colorVar, type: "bar" | "line", unit, digits, spanGaps, points }]
 *  reference: [{ value, label }]  dashed target lines
 * Every chart has a "Show as table" view so no value depends on hovering.
 */
export function TimeChart({ title, description, rows = [], series, reference = [], height = 220, yMin, yMax, yStep, labelFor, loading = false }) {
  const [themeTick, setThemeTick] = useState(0);
  useEffect(() => onThemeChange(() => setThemeTick((t) => t + 1)), []);

  const labels = rows.map((r) => labelFor?.(r) ?? shortDay(r.day));
  const anyLine = series.some((s) => s.type === "line");

  const { data, options } = useMemo(() => {
    const t = chartTheme();
    const datasets = series.map((s) => {
      const c = t.color(s.colorVar);
      const values = rows.map((r) => (typeof r[s.key] === "number" ? r[s.key] : null));
      const lastIndex = values.reduce((last, v, i) => (v !== null ? i : last), -1);
      if (s.type === "line") {
        return {
          type: "line",
          label: s.label,
          data: values,
          borderColor: c,
          backgroundColor: c,
          borderWidth: 2,
          tension: 0.2,
          spanGaps: s.spanGaps ?? false,
          pointRadius: (ctx) => (s.points || ctx.dataIndex === lastIndex ? 4 : 0),
          pointHoverRadius: 5,
          pointHitRadius: 12,
          pointBorderColor: t.surface,
          pointBorderWidth: 2,
          pointStyle: "circle",
          order: 0,
        };
      }
      return {
        type: "bar",
        label: s.label,
        data: values,
        backgroundColor: c,
        hoverBackgroundColor: chartColor(c).alpha(0.78).rgbString(),
        borderRadius: 4,
        borderSkipped: "start",
        maxBarThickness: 24,
        categoryPercentage: 0.8,
        barPercentage: 0.9,
        order: 1,
      };
    });

    const unitOf = (i) => series[i]?.unit ?? "";
    const digitsOf = (i) => series[i]?.digits ?? 0;

    return {
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        layout: { padding: { top: 18 } },
        scales: {
          x: {
            grid: { display: false },
            border: { color: t.axis },
            ticks: { color: t.muted, maxRotation: 0, autoSkip: true, autoSkipPadding: 14 },
          },
          y: {
            beginAtZero: yMin === undefined,
            min: yMin,
            max: yMax,
            grid: { color: t.grid, lineWidth: 1 },
            border: { display: false },
            ticks: { color: t.muted, stepSize: yStep, maxTicksLimit: 5, callback: (v) => compact(v) },
          },
        },
        plugins: {
          legend: { display: false },
          crosshair: { enabled: anyLine, color: t.axis },
          referenceLine: { lines: reference.filter((r) => r.value != null), color: t.muted, background: t.surface, font: '"Archivo Variable", sans-serif' },
          tooltip: {
            backgroundColor: t.tooltip,
            titleColor: t.onTooltip,
            bodyColor: t.onTooltip,
            padding: 10,
            cornerRadius: 8,
            usePointStyle: true,
            boxWidth: 14,
            boxPadding: 6,
            titleFont: { weight: "normal" },
            bodyFont: { weight: "bold" },
            callbacks: {
              title: (items) => (rows[items[0].dataIndex]?.day ? formatDay(rows[items[0].dataIndex].day, { weekday: "short", day: "numeric", month: "short" }) : items[0].label),
              label: (item) => (item.raw == null ? `No data  ${item.dataset.label}` : `${fmt(item.raw, digitsOf(item.datasetIndex))} ${unitOf(item.datasetIndex)}  ${item.dataset.label}`),
              labelPointStyle: () => ({ pointStyle: "line", rotation: 0 }),
              labelColor: (item) => ({ borderColor: item.dataset.borderColor || item.dataset.backgroundColor, backgroundColor: item.dataset.borderColor || item.dataset.backgroundColor, borderWidth: 3 }),
            },
          },
        },
      },
    };
  }, [rows, series, reference, labels.join("|"), yMin, yMax, yStep, anyLine, themeTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = `${title}. ${series.map((s) => s.label).join(" and ")} for ${rows.length} days. Use "Show as table" to read every value.`;

  return (
    <figure className="min-w-0">
      {(title || series.length > 1) && (
        <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            {title && <p className="font-bold text-ink">{title}</p>}
            {description && <p className="text-sm text-muted">{description}</p>}
          </div>
          {series.length > 1 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
              {series.map((s) => (
                <li key={s.key} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={s.type === "line" ? "h-0.5 w-4 rounded" : "size-2.5 rounded-sm"} style={{ background: `var(${s.colorVar})` }} />
                  {s.label}
                </li>
              ))}
            </ul>
          )}
        </figcaption>
      )}
      <div className={`relative transition-opacity ${loading ? "opacity-50" : ""}`} style={{ height }}>
        <Chart type="bar" data={data} options={options} role="img" aria-label={summary} />
      </div>
      <details className="group mt-2">
        <summary className="cursor-pointer text-sm font-bold text-muted hover:text-ink">Show as table</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-line">
          <table className="num w-full text-left text-sm">
            <thead className="sticky top-0 bg-sunken text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Day</th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="px-3 py-2 text-right font-bold">
                    {s.label} {s.unit && <span className="font-normal">({s.unit})</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.day} className="border-t border-line">
                  <th scope="row" className="px-3 py-1.5 font-normal text-ink-2">
                    {labelFor?.(r) ?? formatDay(r.day, { weekday: "short", day: "numeric", month: "short" })}
                  </th>
                  {series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right text-ink">
                      {typeof r[s.key] === "number" ? fmt(r[s.key], s.digits ?? 0) : "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

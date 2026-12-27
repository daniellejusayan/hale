// Chart.js setup: register only the pieces we use (smaller bundle) and add two
// small plugins: a crosshair for line charts and labelled reference lines.
import { Chart, BarController, LineController, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler, Tooltip } from "chart.js";

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Current theme colours for charts, read from the CSS variables in index.css. */
export function chartTheme() {
  return {
    surface: css("--c-surface"),
    text: css("--c-ink"),
    muted: css("--c-muted"),
    grid: css("--c-grid"),
    axis: css("--c-axis"),
    tooltip: css("--c-tooltip"),
    onTooltip: css("--c-on-tooltip"),
    color: (token) => css(token),
  };
}

// Vertical hairline that follows the pointer on line charts.
const crosshair = {
  id: "crosshair",
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts?.enabled) return;
    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (!active.length) return;
    const x = active[0].element.x;
    const { top, bottom } = chart.chartArea;
    const ctx = chart.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.lineWidth = 1;
    ctx.strokeStyle = opts.color;
    ctx.stroke();
    ctx.restore();
  },
};

// Dashed target line across the plot with its name and number at the right end.
const referenceLine = {
  id: "referenceLine",
  afterDatasetsDraw(chart, _args, opts) {
    const lines = opts?.lines ?? [];
    if (!lines.length) return;
    const { ctx, chartArea } = chart;
    const y = chart.scales.y;
    for (const line of lines) {
      const yPos = y.getPixelForValue(line.value);
      if (yPos < chartArea.top - 1 || yPos > chartArea.bottom + 1) continue;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = opts.color;
      ctx.moveTo(chartArea.left, yPos);
      ctx.lineTo(chartArea.right, yPos);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `600 12px ${opts.font}`;
      ctx.fillStyle = opts.color;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      // a little surface behind the text so bars don't cut through it
      const text = line.label;
      const w = ctx.measureText(text).width;
      ctx.fillStyle = opts.background;
      ctx.fillRect(chartArea.right - w - 6, yPos - 17, w + 6, 15);
      ctx.fillStyle = opts.color;
      ctx.fillText(text, chartArea.right - 2, yPos - 3);
      ctx.restore();
    }
  },
};

let registered = false;
export function registerCharts() {
  if (registered) return;
  Chart.register(BarController, LineController, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler, Tooltip, crosshair, referenceLine);
  Chart.defaults.font.family = '"Archivo Variable", system-ui, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.animation.duration = 350;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) Chart.defaults.animation = false;
  registered = true;
}

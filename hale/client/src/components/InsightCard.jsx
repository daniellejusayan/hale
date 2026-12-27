import { Link } from "react-router";
import { TriangleAlert, Lightbulb, CircleCheck } from "lucide-react";

const TONE = {
  caution: { icon: TriangleAlert, label: "Heads up", iconClass: "text-warn", bar: "bg-warn" },
  suggestion: { icon: Lightbulb, label: "Suggestion", iconClass: "text-turmeric-text", bar: "bg-turmeric" },
  positive: { icon: CircleCheck, label: "Nice work", iconClass: "text-pandan-text", bar: "bg-pandan" },
};

/** One recommendation. The icon and the word ("Heads up") carry the tone, not colour alone. */
export function InsightCard({ insight, compact = false }) {
  const tone = TONE[insight.tone] ?? TONE.suggestion;
  const Icon = tone.icon;
  return (
    <article className={`relative flex gap-3 ${compact ? "py-3" : "panel p-4 sm:p-5"}`}>
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${tone.iconClass}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{tone.label}</p>
        <h3 className="font-sans text-[15px] font-bold" style={{ fontStretch: "100%" }}>
          {insight.title}
        </h3>
        <p className="mt-1 text-[15px] text-ink-2">{insight.body}</p>
        {insight.action?.href ? (
          <a href={insight.action.href} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-bold text-pandan-text underline-offset-2 hover:underline">
            {insight.action.label}
          </a>
        ) : insight.action ? (
          <Link to={insight.action.to} className="mt-2 inline-block text-sm font-bold text-pandan-text underline-offset-2 hover:underline">
            {insight.action.label}
          </Link>
        ) : null}
      </div>
    </article>
  );
}

/**
 * A section opens with a thick rule and a title, like a nutrition label.
 * `as="panel"` puts it on a white surface; otherwise it sits on the page.
 */
export function Section({ title, description, action, children, className = "", panel = false, headingLevel = 2, id }) {
  const H = `h${headingLevel}`;
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={`${panel ? "panel px-5 pt-4 pb-5 sm:px-6" : ""} ${className}`}>
      <div className={`rule-head mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2`}>
        <div className="min-w-0">
          <H id={id ? `${id}-title` : undefined} className="text-lg font-bold sm:text-xl">
            {title}
          </H>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function PageHeader({ title, description, action, children }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-extrabold sm:text-[2.125rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
        {children}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

/** Label + big number, for rows of key figures. */
export function Stat({ label, value, unit, hint, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-0.5 text-[1.6rem] leading-tight font-bold text-ink">
        {value}
        {unit && <span className="ml-1 text-base font-normal text-muted">{unit}</span>}
      </p>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong px-5 py-8 sm:items-center sm:text-center">
      {Icon && <Icon aria-hidden className="size-7 text-muted" />}
      <div>
        <p className="font-bold text-ink">{title}</p>
        {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
      <span className="flex-1">{error.message || "Something went wrong."}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-bold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-sunken ${className}`} />;
}

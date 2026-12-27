export function LogoMark({ className = "size-7" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-pandan" />
      <rect x="7" y="8" width="18" height="4" rx="1" className="fill-on-pandan" />
      <rect x="7" y="15" width="13" height="2.5" rx="1.25" className="fill-on-pandan" />
      <rect x="7" y="21" width="8" height="2.5" rx="1.25" className="fill-on-pandan" />
    </svg>
  );
}

export function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark />
      <span className="display text-[1.4rem] leading-none font-extrabold tracking-tight" style={{ fontStretch: "125%" }}>
        hale
      </span>
    </span>
  );
}

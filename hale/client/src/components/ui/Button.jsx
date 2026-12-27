import { forwardRef } from "react";
import { Link } from "react-router";
import { LoaderCircle } from "lucide-react";

const VARIANTS = {
  primary: "bg-pandan text-on-pandan hover:bg-pandan-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink/40 hover:bg-sunken",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-danger text-white hover:brightness-110 dark:text-paper",
  dangerGhost: "text-danger hover:bg-danger-soft",
};
const SIZES = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-sm",
  md: "h-10 gap-2 rounded-[10px] px-4 text-[15px]",
  lg: "h-12 gap-2 rounded-xl px-5 text-base",
  icon: "size-9 justify-center rounded-lg",
};

export const buttonClass = (variant = "primary", size = "md", extra = "") =>
  `inline-flex shrink-0 items-center justify-center font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;

export const Button = forwardRef(function Button({ variant = "primary", size = "md", loading = false, className = "", children, disabled, type = "button", ...props }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, size, className)} {...props}>
      {loading && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

export function ButtonLink({ to, variant = "primary", size = "md", className = "", children, ...props }) {
  return (
    <Link to={to} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

export function IconButton({ label, children, className = "", ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={`inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-sunken hover:text-ink ${className}`} {...props}>
      {children}
    </button>
  );
}

import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, Dumbbell, Utensils, Brain, Target, ChartLine, Lightbulb, Settings, LogOut, Plus, Droplet, Smile, Moon, Ellipsis, X, LoaderCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { Logo } from "../ui/Logo.jsx";
import { NotificationBell } from "./NotificationBell.jsx";
import { ReminderEngine } from "./ReminderEngine.jsx";
import { WakeBanner } from "./WakeBanner.jsx";
import { ConfirmDialog } from "../ui/Modal.jsx";
import { post } from "../../lib/api.js";
import { todayLocal } from "../../lib/dates.js";
import { emitDataChanged } from "../../lib/events.js";
import { glassMl, fmtWater } from "../../lib/units.js";

export const NAV = [
  { to: "/dashboard", label: "Today", icon: LayoutDashboard },
  { to: "/fitness", label: "Fitness", icon: Dumbbell },
  { to: "/nutrition", label: "Nutrition", icon: Utensils },
  { to: "/mind", label: "Mind", icon: Brain },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/progress", label: "Progress", icon: ChartLine },
  { to: "/coach", label: "Coach", icon: Lightbulb },
];

function SideLink({ to, label, icon: Icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold transition-colors ${isActive ? "bg-surface text-ink ring-1 ring-line" : "text-ink-2 hover:bg-sunken hover:text-ink"}`
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden className={`size-5 ${isActive ? "text-pandan-text" : "text-muted"}`} />
          {label}
        </>
      )}
    </NavLink>
  );
}

function QuickLog() {
  const [open, setOpen] = useState(false);
  const { units } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const addWater = async () => {
    setOpen(false);
    try {
      const log = await post(`/daily/${todayLocal()}/increment`, { field: "waterMl", amount: glassMl(units) });
      toast.success(`Water today: ${fmtWater(log.waterMl, units)}`, { title: "Glass of water added" });
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const go = (to) => {
    setOpen(false);
    navigate(to);
  };
  const items = [
    { label: "Workout", icon: Dumbbell, onClick: () => go("/fitness?new=1") },
    { label: "Food", icon: Utensils, onClick: () => go("/nutrition?add=1") },
    { label: `Glass of water (${fmtWater(glassMl(units), units)})`, icon: Droplet, onClick: addWater },
    { label: "Mood check-in", icon: Smile, onClick: () => go("/mind?checkin=1") },
    { label: "Sleep or weight", icon: Moon, onClick: () => go("/dashboard?body=1") },
  ];

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-pandan px-3.5 font-bold text-on-pandan hover:bg-pandan-hover sm:px-4">
        <Plus aria-hidden className="size-5" />
        <span className="hidden sm:inline">Log</span>
        <span className="sr-only sm:hidden">Log something</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-xl bg-surface p-1.5 shadow-xl ring-1 ring-line">
          {items.map(({ label, icon: Icon, onClick }) => (
            <button key={label} role="menuitem" type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] text-ink hover:bg-sunken focus:bg-sunken focus:outline-none">
              <Icon aria-hidden className="size-4.5 text-muted" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Log out" with a small "Are you sure?" step. */
function LogOutButton({ className }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className={className}>
        <LogOut aria-hidden className="size-5 text-muted" /> Log out
      </button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Log out of Hale?"
        message={
          user?.isDemo
            ? "This is a demo account, so you won't be able to come back to it. You can start a fresh demo any time."
            : "Your data is saved. You can log back in any time with your email and password."
        }
        confirmLabel="Log out"
        tone="primary"
        busy={busy}
        onConfirm={async () => {
          setBusy(true);
          await logout();
          navigate("/");
        }}
      />
    </>
  );
}

function MobileMore({ open, onClose }) {
  if (!open) return null;
  const extra = [...NAV.slice(4), { to: "/settings", label: "Settings", icon: Settings }];
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <nav aria-label="More" className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-4 pb-8 ring-1 ring-line">
        <div className="mb-2 flex items-center justify-between">
          <p className="display text-lg font-bold">More</p>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-sunken" aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {extra.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
          <LogOutButton className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold text-ink-2 hover:bg-sunken" />
        </div>
      </nav>
    </div>
  );
}

export default function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const mainRef = useRef(null);

  // Move focus to the page on navigation (screen readers announce the new page).
  useEffect(() => {
    setMoreOpen(false);
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const initials = (user?.name || "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-bold">
        Skip to content
      </a>
      <WakeBanner />
      <ReminderEngine />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <NavLink to="/dashboard" className="mb-8 px-2" aria-label="Hale home">
          <Logo />
        </NavLink>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <SideLink to="/settings" label="Settings" icon={Settings} />
          <LogOutButton className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold text-ink-2 hover:bg-sunken hover:text-ink" />
          {user?.isDemo && <p className="mt-3 rounded-lg bg-turmeric-soft px-3 py-2 text-sm text-turmeric-text">Demo account with sample data. It's deleted after 24 hours.</p>}
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
          <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <NavLink to="/dashboard" className="lg:hidden" aria-label="Hale home">
              <Logo />
            </NavLink>
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell />
              <QuickLog />
              <NavLink to="/settings" className="hidden size-10 items-center justify-center rounded-full bg-pea-soft text-sm font-bold text-pea-text ring-1 ring-line sm:inline-flex" aria-label="Profile and settings" title="Profile and settings">
                {initials}
              </NavLink>
            </div>
          </div>
        </header>

        <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto max-w-[1180px] px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-10 lg:pb-16">
          <Suspense
            fallback={
              <div className="flex items-center gap-2 py-20 text-muted">
                <LoaderCircle className="size-5 animate-spin" /> Loading…
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.slice(0, 4).map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold ${isActive ? "text-pandan-text" : "text-muted"}`}>
              <Icon aria-hidden className="size-5" />
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMoreOpen(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold text-muted" aria-haspopup="dialog">
            <Ellipsis aria-hidden className="size-5" />
            More
          </button>
        </div>
      </nav>
      <MobileMore open={moreOpen} onClose={() => setMoreOpen(false)} />
    </div>
  );
}

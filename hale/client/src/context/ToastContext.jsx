import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleAlert, Info, X } from "lucide-react";

const ToastContext = createContext(null);
const ICONS = { success: CircleCheck, error: CircleAlert, info: Info };
const TONES = {
  success: "border-pandan/40",
  error: "border-danger/50",
  info: "border-line-strong",
};

/** Small messages in the corner: "Workout saved", "Couldn't save"... */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (message, { type = "success", title, duration = 4000 } = {}) => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { id, message, type, title }]);
      if (duration) setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );
  const toast = useMemo(
    () => ({ success: (m, o) => show(m, { ...o, type: "success" }), error: (m, o) => show(m, { ...o, type: "error", duration: 6000 }), info: (m, o) => show(m, { ...o, type: "info" }) }),
    [show],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6">
        {toasts.map((t) => {
          const Icon = ICONS[t.type];
          return (
            <div key={t.id} role={t.type === "error" ? "alert" : "status"} className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border-l-4 bg-surface px-4 py-3 shadow-lg ring-1 ring-line ${TONES[t.type]}`}>
              <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${t.type === "error" ? "text-danger" : t.type === "success" ? "text-pandan-text" : "text-muted"}`} />
              <div className="min-w-0 flex-1 text-sm">
                {t.title && <p className="font-bold text-ink">{t.title}</p>}
                <p className="text-ink-2">{t.message}</p>
              </div>
              <button type="button" onClick={() => dismiss(t.id)} className="rounded p-0.5 text-muted hover:text-ink" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

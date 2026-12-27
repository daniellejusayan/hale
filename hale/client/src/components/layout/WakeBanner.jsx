import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { onServerWaking } from "../../lib/api.js";

/** Explains the delay when the free server is waking up from sleep. */
export function WakeBanner() {
  const [waking, setWaking] = useState(false);
  useEffect(() => onServerWaking(setWaking), []);
  if (!waking) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[65] flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm text-paper">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      Waking up the server. Free hosting sleeps when it's quiet, so this can take up to a minute.
    </div>
  );
}

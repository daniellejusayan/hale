import { useCallback, useEffect, useState } from "react";
import { get } from "../lib/api.js";
import { onDataChanged } from "../lib/events.js";

/**
 * Loads `path` from the API and reloads it whenever the path changes or the app
 * announces new data. While reloading, the previous data stays on screen.
 */
export function useApi(path, { enabled = true, live = true } = {}) {
  const [state, setState] = useState({ data: undefined, error: null, loading: Boolean(path && enabled) });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!path || !enabled) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    get(path, { signal: controller.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name !== "AbortError") setState((s) => ({ ...s, error, loading: false }));
      });
    return () => controller.abort();
  }, [path, enabled, version]);

  useEffect(() => (live ? onDataChanged(reload) : undefined), [live, reload]);

  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater })), []);
  return { ...state, reload, setData };
}

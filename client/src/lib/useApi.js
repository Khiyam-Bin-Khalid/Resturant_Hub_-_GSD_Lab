import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/**
 * Fetch a GET endpoint, with an optional refresh interval.
 *
 * Guarantees for callers:
 *  - `data` is never stale: it always belongs to the current `path`.
 *  - An aborted request (StrictMode double-run, path change, unmount) never flips
 *    `loading` to false, so pages never see "not loading, no data, no error".
 */
export function useApi(path, { interval } = {}) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const ctrl = useRef(null);

  const load = useCallback(async () => {
    if (!path) return;
    ctrl.current?.abort();
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const d = await api.get(path, { signal: controller.signal });
      if (!controller.signal.aborted) setState({ path, data: d, error: null });
    } catch (e) {
      if (controller.signal.aborted || e.name === 'AbortError') return;
      // Keep showing the last good data during a refresh; only surface the error.
      setState((s) => ({ path, data: s.path === path ? s.data : null, error: e }));
    }
  }, [path]);

  useEffect(() => {
    load();
    const t = interval ? setInterval(load, interval) : null;
    return () => {
      if (t) clearInterval(t);
      ctrl.current?.abort();
    };
  }, [load, interval]);

  const current = state.path === path;
  const data = current ? state.data : null;
  const error = current ? state.error : null;

  const setData = useCallback(
    (updater) =>
      setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })),
    [],
  );

  return { data, error, loading: !data && !error, reload: load, setData };
}

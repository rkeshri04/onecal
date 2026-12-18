import { useCallback, useEffect, useState } from 'preact/hooks';
import { parsePrefs, type Prefs } from '../lib/prefs.ts';

const KEY = 'onecal:prefs';

/** Storage can be blocked, in which case preferences last until the page closes. */
const load = (): Prefs => {
  try {
    return parsePrefs(localStorage.getItem(KEY));
  } catch {
    return parsePrefs(null);
  }
};

export type UpdatePrefs = (change: (prefs: Prefs) => Prefs) => void;

export function usePrefs(): [Prefs, UpdatePrefs] {
  const [prefs, setPrefs] = useState(load);

  // Keeps other open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setPrefs(parsePrefs(e.newValue));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback<UpdatePrefs>((change) => {
    setPrefs((was) => {
      const next = change(was);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Kept in memory only.
      }
      return next;
    });
  }, []);

  return [prefs, update];
}

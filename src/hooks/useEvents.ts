import { useEffect, useState } from 'preact/hooks';
import type { DataFile, EventFile } from '../schema/event.ts';
import type { FixtureName } from '../lib/fixture-names.ts';

export type Loaded = DataFile | EventFile;

interface Result {
  file: Loaded | null;
  failed: boolean;
  /** True when the service worker answered from the device because the network didn't. */
  offline: boolean;
}

/** Loads the fetched events, or a fixture. Reloads on a new day, on reconnect and on return to the app. */
export function useEvents(fixture: FixtureName | null, today: string): Result {
  const [loaded, setLoaded] = useState<{ file: Loaded; offline: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [wakes, setWakes] = useState(0);

  useEffect(() => {
    const wake = () => {
      if (document.visibilityState === 'visible') setWakes((n) => n + 1);
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await fetch(`/data/${fixture ?? 'events'}.json`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(response.statusText);
      const file = (await response.json()) as Loaded;
      if (current) setLoaded({ file, offline: response.headers.has('x-onecal-offline') });
    };
    load().catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [fixture, today, wakes]);

  // A failed reload keeps what is already on screen.
  return { file: loaded?.file ?? null, offline: loaded?.offline ?? false, failed: failed && !loaded };
}

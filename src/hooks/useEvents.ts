import { useEffect, useState } from 'preact/hooks';
import type { DataFile, EventFile } from '../schema/event.ts';
import type { FixtureName } from '../lib/fixture-names.ts';

export type Loaded = DataFile | EventFile;

/** Loads the fetched events, or a fixture, and reloads when the day changes. */
export function useEvents(fixture: FixtureName | null, today: string): { file: Loaded | null; failed: boolean } {
  const [file, setFile] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`/data/${fixture ?? 'events'}.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<Loaded>) : Promise.reject(new Error(r.statusText))))
      .then(setFile, () => setFailed(true));
  }, [fixture, today]);
  // A failed reload keeps what is already on screen.
  return { file, failed: failed && !file };
}

/** Compares each run with the one before it and says what looks wrong. */
import type { DataFile, OneCalEvent } from '../schema/event.ts';
import { fetchWindow, type Store } from './run.ts';

export interface SourceHealth {
  id: string;
  ok: boolean;
  /** Events from the last successful run, and from the one before. Null if there is none. */
  count: number | null;
  previous: number | null;
  last_success: string | null;
  added: number;
  removed: number;
  /** Same id, new start time or title. */
  changed: number;
  error?: string;
}

export interface Alert {
  id: string;
  message: string;
}

export interface Health {
  generated_at: string;
  sources: SourceHealth[];
  alerts: Alert[];
}

/** A change in event count beyond this share is suspicious. */
const SWING = 0.5;

function diff(before: OneCalEvent[], after: OneCalEvent[]) {
  const old = new Map(before.map((e) => [e.id, e]));
  let added = 0;
  let changed = 0;
  for (const event of after) {
    const was = old.get(event.id);
    if (!was) added++;
    else if (was.start_utc !== event.start_utc || was.title !== event.title) changed++;
    old.delete(event.id);
  }
  return { added, changed, removed: old.size };
}

/** An alert is raised once, by the run where the problem first shows. */
function alert({ ok, count, error }: SourceHealth, last: SourceHealth | undefined): string | null {
  if (!ok) return last?.ok === false ? null : `Fetch failed: ${error}`;
  if (count === 0) return last?.count === 0 ? null : 'Returned no events.';
  const before = last?.count;
  if (!before || count === null || Math.abs(count - before) / before <= SWING) return null;
  return `Went from ${before} to ${count} events.`;
}

export function assess(
  previous: Health | null,
  before: Store,
  store: Store,
  data: DataFile,
  errors: Record<string, string>,
): Health {
  // Events that only aged out of the window are not a change.
  const from = fetchWindow(new Date(data.generated_at)).from.getTime();
  const alerts: Alert[] = [];

  const sources = data.sources.map(({ id, stale, fetched_at }) => {
    const last = previous?.sources.find((s) => s.id === id);
    const current = store[id]?.events ?? [];
    const old = before[id]?.events.filter((e) => Date.parse(e.start_utc) >= from);
    const health: SourceHealth = {
      id,
      ok: !stale,
      count: stale ? (last?.count ?? null) : current.length,
      previous: stale ? (last?.previous ?? null) : (last?.count ?? null),
      last_success: fetched_at,
      ...(stale || !old ? { added: 0, changed: 0, removed: 0 } : diff(old, current)),
      ...(stale ? { error: errors[id] ?? 'Unknown error' } : {}),
    };
    const message = alert(health, last);
    if (message) alerts.push({ id, message });
    return health;
  });

  return { generated_at: data.generated_at, sources, alerts };
}

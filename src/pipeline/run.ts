/** Runs every adapter and merges the results with the last good data. */
import type { Adapter, AdapterContext } from '../adapters/types.ts';
import { eventSchema, type DataFile, type OneCalEvent, type SourceStatus } from '../schema/event.ts';

/** What each source last delivered. Feeds are built from this, beyond the week in events.json. */
export type Store = Record<string, { fetched_at: string; events: OneCalEvent[] }>;

const DAY_MS = 86_400_000;
/** Two days back covers "yesterday" in every time zone. */
const DAYS_BACK = 2;
const WINDOW_DAYS = 11;

export function fetchWindow(now: Date): { from: Date; to: Date } {
  const midnight = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  const from = new Date(midnight - DAYS_BACK * DAY_MS);
  return { from, to: new Date(from.getTime() + WINDOW_DAYS * DAY_MS) };
}

/** Drops events that fail the schema, and fails the source if none survive. */
function validate(events: unknown[], log: (message: string) => void): OneCalEvent[] {
  const byId = new Map<string, OneCalEvent>();
  let rejected = 0;
  for (const candidate of events) {
    const result = eventSchema.safeParse(candidate);
    if (result.success) byId.set(result.data.id, result.data);
    else rejected++;
  }
  if (rejected) log(`${rejected} of ${events.length} events failed validation`);
  if (rejected && !byId.size) throw new Error('No event passed validation');
  return [...byId.values()];
}

const upcoming = (events: OneCalEvent[], from: Date) => events.filter((e) => Date.parse(e.start_utc) >= from.getTime());

export async function runPipeline(
  adapters: Adapter[],
  previous: Store,
  now: Date,
  getText: AdapterContext['getText'],
  log: (message: string) => void = console.warn,
): Promise<{ store: Store; data: DataFile; errors: Record<string, string> }> {
  const { from, to } = fetchWindow(now);
  const context: AdapterContext = { from, to, getText, fetchedAt: now.toISOString() };

  const errors: Record<string, string> = {};
  const results = await Promise.all(
    adapters.map(async ({ id, run }) => {
      const say = (message: string) => log(`${id}: ${message}`);
      try {
        const events = upcoming(validate(await run(context), say), from);
        return { id, stale: false, entry: { fetched_at: context.fetchedAt, events } };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        errors[id] = reason.replace(/\s+/g, ' ').slice(0, 200);
        say(`failed, keeping last good data. ${reason}`);
        const last = previous[id];
        return { id, stale: true, entry: last && { ...last, events: upcoming(last.events, from) } };
      }
    }),
  );

  const store: Store = {};
  const sources: SourceStatus[] = [];
  const events: OneCalEvent[] = [];
  for (const { id, stale, entry } of results) {
    if (entry) store[id] = entry;
    const current = entry?.events.filter((e) => Date.parse(e.start_utc) < to.getTime()) ?? [];
    events.push(...current);
    sources.push({ id, stale, fetched_at: entry?.fetched_at ?? null, count: current.length });
  }
  events.sort((a, b) => a.start_utc.localeCompare(b.start_utc) || a.id.localeCompare(b.id));

  return { store, data: { generated_at: context.fetchedAt, sources, events }, errors };
}

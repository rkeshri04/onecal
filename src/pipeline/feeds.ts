/** The ICS subscribe feeds: one per category and one per league or agency. */
import { DURATION_MINUTES } from '../lib/durations.ts';
import { writeIcs, type IcsEntry } from '../lib/ics.ts';
import type { OneCalEvent } from '../schema/event.ts';
import type { Store } from './run.ts';

interface Feed {
  name: string;
  includes: (event: OneCalEvent) => boolean;
}

const category = (id: OneCalEvent['category'], name: string): [string, Feed] => [id, { name, includes: (e) => e.category === id }];
const league = (slug: string, subcategory: string): [string, Feed] => [
  slug,
  { name: subcategory, includes: (e) => e.subcategory === subcategory },
];

/** A fixed list, so a subscribed URL never disappears during a quiet week. */
export const FEEDS: Record<string, Feed> = Object.fromEntries([
  category('sports', 'Sports'),
  category('econ', 'Economy'),
  category('launch', 'Launches'),
  category('motorsport', 'Motorsport'),
  league('nfl', 'NFL'),
  league('nba', 'NBA'),
  league('premier-league', 'Premier League'),
  league('bls', 'BLS'),
  league('bea', 'BEA'),
  league('fomc', 'FOMC'),
  league('f1', 'F1'),
]);

function toEntry(e: OneCalEvent): IcsEntry {
  const allDay = e.time_precision === 'day' || e.time_precision === 'tbd';
  const end = e.end_utc ?? new Date(Date.parse(e.start_utc) + DURATION_MINUTES[e.category] * 60_000).toISOString();
  return {
    uid: `${e.id}@onecal`,
    stamp: e.fetched_at,
    start: e.start_utc,
    end: allDay ? null : end,
    summary: e.time_precision === 'tbd' ? `${e.title} (time to be decided)` : e.title,
    url: e.links.watch ?? e.links.source,
  };
}

export function buildFeed(id: string, store: Store): string {
  const feed = FEEDS[id]!;
  const events = Object.values(store)
    .flatMap((source) => source.events)
    .filter(feed.includes)
    .sort((a, b) => a.start_utc.localeCompare(b.start_utc) || a.id.localeCompare(b.id));
  return writeIcs(`OneCal: ${feed.name}`, events.map(toEntry));
}

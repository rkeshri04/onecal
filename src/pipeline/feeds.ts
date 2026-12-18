/** The ICS subscribe feeds: one per category and one per league or agency. */
import { DURATION_MINUTES } from '../lib/durations.ts';
import { FEED_LIST } from '../lib/feed-list.ts';
import { writeIcs, type IcsEntry } from '../lib/ics.ts';
import type { OneCalEvent } from '../schema/event.ts';
import type { Store } from './run.ts';

interface Feed {
  name: string;
  includes: (event: OneCalEvent) => boolean;
}

export const FEEDS: Record<string, Feed> = Object.fromEntries(
  FEED_LIST.map((feed) => [
    feed.slug,
    {
      name: feed.name,
      includes: (e: OneCalEvent) =>
        'category' in feed ? e.category === feed.category : e.subcategory === feed.subcategory,
    },
  ]),
);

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

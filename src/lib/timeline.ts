import type { Category } from '../schema/event.ts';
import { DURATION_MINUTES } from './durations.ts';
import type { Ranked } from './rank.ts';
import { isUntimed } from './timing.ts';

export interface Cluster {
  kind: 'cluster';
  id: string;
  category: Category;
  subcategory: string;
  start: number;
  items: Ranked[];
  /** True when other events from this league also have their own rows nearby. */
  more: boolean;
}

export type Entry = ({ kind: 'event'; id: string } & Ranked) | Cluster;

export type Part = 'live' | 'overnight' | 'morning' | 'afternoon' | 'tonight' | 'anytime';

export interface Section {
  part: Part;
  entries: Entry[];
}

export interface Timeline {
  earlier: Entry[];
  upcoming: Section[];
}

const MIN_CLUSTER = 3;
/** League rows per category in one part of the day; the other leagues share a row. */
const LEAGUE_ROWS = 2;

export const partOfDay = (ms: number): Part => {
  const h = new Date(ms).getHours();
  if (h < 5) return 'overnight';
  if (h < 12) return 'morning';
  return h < 17 ? 'afternoon' : 'tonight';
};

const partOf = (r: Ranked): Part => (isUntimed(r.event) ? 'anytime' : partOfDay(r.start));

/** A score settles it; without one, the end time or the usual length does. */
export const isPast = (r: Ranked, now: number): boolean => {
  if (r.live) return r.live.state === 'final';
  return (r.event.end_utc ? Date.parse(r.event.end_utc) : r.start + DURATION_MINUTES[r.event.category] * 60_000) <= now;
};

const single = (r: Ranked): Entry => ({ kind: 'event', id: r.event.id, ...r });

const toCluster = (items: Ranked[], id: string, subcategory: string, more: boolean): Cluster => {
  const first = items[0]!;
  return {
    kind: 'cluster',
    id,
    category: first.event.category,
    subcategory,
    start: first.start,
    items,
    more,
  };
};

const groupBy = (items: Ranked[], key: (r: Ranked) => string): [string, Ranked[]][] => {
  const groups = new Map<string, Ranked[]>();
  for (const r of items) {
    const k = key(r);
    const group = groups.get(k);
    if (group) group.push(r);
    else groups.set(k, [r]);
  }
  return [...groups];
};

const categoryKey = (r: Ranked) => `${partOf(r)}:${r.event.category}`;
const leagueKey = (r: Ranked) => `${categoryKey(r)}:${r.event.subcategory}`;

/**
 * Folds low-ranked events into single rows within each part of the day. The biggest
 * leagues get their own row; the rest share one per category.
 */
export function toEntries(ranked: Ranked[], prefix = 'cluster'): Entry[] {
  const shown = ranked.filter((r) => r.tier < 4);
  const shownLeagues = new Set(shown.map(leagueKey));
  const entries: Entry[] = shown.map(single);
  const leftovers: Ranked[] = [];

  const perCategory = new Map<string, number>();
  const leagues = groupBy(ranked.filter((r) => r.tier === 4), leagueKey).sort((a, b) => b[1].length - a[1].length);
  for (const [key, items] of leagues) {
    const category = categoryKey(items[0]!);
    const used = perCategory.get(category) ?? 0;
    if (items.length < MIN_CLUSTER || used >= LEAGUE_ROWS) {
      leftovers.push(...items);
      continue;
    }
    perCategory.set(category, used + 1);
    entries.push(toCluster(items, `${prefix}:${key}`, items[0]!.event.subcategory, shownLeagues.has(key)));
  }

  leftovers.sort((a, b) => a.start - b.start);
  const shownCategories = new Set(entries.map((e) => (e.kind === 'event' ? categoryKey(e) : categoryKey(e.items[0]!))));
  for (const [key, items] of groupBy(leftovers, categoryKey)) {
    if (items.length < MIN_CLUSTER) entries.push(...items.map((r) => single({ ...r, tier: 3 })));
    else entries.push(toCluster(items, `${prefix}:${key}`, '', shownCategories.has(key)));
  }

  return entries.sort((a, b) => a.start - b.start);
}

/**
 * `now` is null for any day other than today, which has no "Earlier" fold or "On now" group.
 * Finished, running and future events cluster separately, so a row never mixes them.
 */
export function buildTimeline(ranked: Ranked[], now: number | null): Timeline {
  const finished = now === null ? [] : ranked.filter((r) => isPast(r, now));
  const running = now === null ? [] : ranked.filter((r) => r.start <= now && !isPast(r, now));
  const ahead = now === null ? ranked : ranked.filter((r) => r.start > now);

  const upcoming: Section[] = running.length ? [{ part: 'live', entries: toEntries(running, 'live') }] : [];
  for (const entry of toEntries(ahead)) {
    const part = partOf(entry.kind === 'event' ? entry : entry.items[0]!);
    const last = upcoming.at(-1);
    if (last?.part === part) last.entries.push(entry);
    else upcoming.push({ part, entries: [entry] });
  }
  return { earlier: toEntries(finished, 'earlier'), upcoming };
}

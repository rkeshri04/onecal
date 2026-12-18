/** What the reader follows, mutes and wants more or less of. Stored only on the device. */
import type { Category, OneCalEvent } from '../schema/event.ts';

export interface Prefs {
  /** `league:NBA`, `category:econ` or `team:NBA:Lakers`. */
  follows: string[];
  /** Keys from `likeKey`. */
  more: string[];
  less: string[];
  muted: Category[];
  /** True once the interests strip has been dismissed. */
  asked: boolean;
}

export const NO_PREFS: Prefs = { follows: [], more: [], less: [], muted: [], asked: false };

export const INTERESTS: [key: string, label: string][] = [
  ['league:NFL', 'NFL'],
  ['league:NBA', 'NBA'],
  ['league:Premier League', 'Premier League'],
  ['category:econ', 'Fed and economy'],
  ['category:launch', 'Launches'],
  ['league:F1', 'F1'],
];

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []);

/** Anything missing or malformed falls back to the default. */
export function parsePrefs(json: string | null): Prefs {
  try {
    const raw = JSON.parse(json ?? '{}') as Partial<Record<keyof Prefs, unknown>> | null;
    return {
      follows: strings(raw?.follows),
      more: strings(raw?.more),
      less: strings(raw?.less),
      muted: strings(raw?.muted) as Category[],
      asked: raw?.asked === true,
    };
  } catch {
    return NO_PREFS;
  }
}

export const toggled = <T>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((v) => v !== item) : [...list, item];

export const teamKey = (e: OneCalEvent, team: string): string => `team:${e.subcategory}:${team}`;

/** What "more like this" and "less like this" apply to. */
export function likeKey(e: OneCalEvent): string {
  switch (e.category) {
    case 'sports':
      return `sports:${e.subcategory}`;
    case 'econ':
      return `econ:${e.title}`;
    case 'launch':
      // Starlink flights are routine; judging them shouldn't judge every SpaceX launch.
      return `launch:${e.title.startsWith('Starlink') ? 'Starlink' : e.subcategory}`;
    case 'motorsport':
      return `motorsport:${e.subcategory} ${e.meta.session}`;
    case 'earnings':
      return `earnings:${e.meta.ticker}`;
  }
}

/** Liking one replaces disliking it, and the other way round. */
export function rate(prefs: Prefs, key: string, rating: 'more' | 'less'): Prefs {
  const other = rating === 'more' ? 'less' : 'more';
  return { ...prefs, [rating]: toggled(prefs[rating], key), [other]: prefs[other].filter((k) => k !== key) };
}

export interface Adjustment {
  reason: 'team' | 'topic' | 'more' | 'less';
  /** The preference key that matched. */
  key: string;
  points: number;
}

const POINTS = { team: 25, topic: 12, more: 10, less: -25 };

export function adjustments(e: OneCalEvent, prefs: Prefs): Adjustment[] {
  const found: Adjustment[] = [];
  const add = (reason: Adjustment['reason'], key: string) => found.push({ reason, key, points: POINTS[reason] });

  const team =
    e.category === 'sports' && e.entities.map((t) => teamKey(e, t)).find((key) => prefs.follows.includes(key));
  if (team) add('team', team);
  const topic = [`league:${e.subcategory}`, `category:${e.category}`].find((key) => prefs.follows.includes(key));
  if (topic) add('topic', topic);

  const like = likeKey(e);
  if (prefs.more.includes(like)) add('more', like);
  // Following a team outweighs disliking its league.
  if (prefs.less.includes(like) && !team) add('less', like);
  return found;
}

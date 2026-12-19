/** Every generated phrase on the page. */
import type { Category, OneCalEvent, SourceStatus } from '../schema/event.ts';
import { formatTime } from './dates.ts';
import { likeKey, type Adjustment, type Rating } from './prefs.ts';
import { isSoon, SOON_POINTS, type Ranked, type Tier } from './rank.ts';
import { SOURCE_NAMES, SOURCE_SUBJECTS } from './sources.ts';
import type { Cluster, Part } from './timeline.ts';
import { isUntimed } from './timing.ts';

export const CATEGORY_NAMES: Record<Category, string> = {
  sports: 'Sports',
  econ: 'Economy',
  launch: 'Launches',
  motorsport: 'Motorsport',
  earnings: 'Earnings',
};

export const PART_NAMES: Record<Part, string> = {
  live: 'On now',
  overnight: 'Overnight',
  morning: 'This morning',
  afternoon: 'This afternoon',
  tonight: 'Tonight',
  anytime: 'Time to be decided',
};

/** Headings for days other than today, where "this" and "tonight" would be wrong. */
export const OTHER_DAY_PART_NAMES: Record<Part, string> = {
  live: 'On now',
  overnight: 'Overnight',
  morning: 'Morning',
  afternoon: 'Afternoon',
  tonight: 'Evening',
  anytime: 'Time to be decided',
};

/** Present and past verbs for a league's games, plus the countdown wording. */
const GAME_VERBS: Record<string, [present: string, past: string, countdown: string]> = {
  NBA: ['tip off', 'tipped off', 'Tips off in'],
  'College basketball': ['tip off', 'tipped off', 'Tips off in'],
  NHL: ['face off', 'faced off', 'Faces off in'],
  MLB: ['start', 'started', 'Starts in'],
};
const KICKOFF: [string, string, string] = ['kick off', 'kicked off', 'Kicks off in'];

const NOUNS: Record<Category, string> = {
  sports: 'games',
  econ: 'releases',
  launch: 'launches',
  motorsport: 'sessions',
  earnings: 'reports',
};

/** Leagues whose events aren't games. */
const LEAGUE_NOUNS: Record<string, string> = { Cycling: 'stages' };

const nounFor = (items: Ranked[], subcategory: string, category: Category): string =>
  LEAGUE_NOUNS[subcategory] ?? (items.every((r) => r.event.title.includes(' v ')) ? 'matches' : NOUNS[category]);

export function clusterTitle(c: Cluster): string {
  const noun = nounFor(c.items, c.subcategory, c.category);
  const count = `${c.items.length}${c.more ? ' more' : ''} ${noun}`;
  return c.subcategory ? `${c.subcategory}, ${count}` : count;
}

export function eventDetail(e: OneCalEvent): string | undefined {
  if (e.category === 'econ') {
    const impact = e.meta.impact === 'high' ? 'High impact. ' : '';
    return e.meta.previous ? `${impact}${e.meta.previous}` : impact.trim() || undefined;
  }
  if (e.category === 'sports') return e.meta.note;
  if (e.category === 'launch') return e.meta.pad ? `${e.meta.vehicle} from ${e.meta.pad}` : e.meta.vehicle;
  return undefined;
}

export function countdownVerb(e: OneCalEvent): string {
  if (e.category === 'sports') return (GAME_VERBS[e.subcategory] ?? KICKOFF)[2];
  if (e.category === 'launch') return 'Launches in';
  return e.category === 'econ' ? 'Out in' : 'Starts in';
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Jobs report" reads as "the jobs report"; "CPI report" and "Fed rate decision" keep their capitals. */
const midSentence = (s: string): string => s.replace(/^(?!Fed )[A-Z](?=[a-z])/, (c) => c.toLowerCase());

/** `day` is "today" or "on Monday", for events whose time isn't known. */
function untimedClause(e: OneCalEvent, day: string): string {
  if (e.category === 'sports') {
    return e.entities.length ? `${e.entities.join(' and ')} play ${day}` : `the ${e.title} is ${day}`;
  }
  if (e.category === 'earnings') return `${e.title} reports ${day}`;
  if (e.category === 'launch') return `${e.title.replace(/ flight \d+$/, '')} may launch ${day}`;
  if (e.category === 'econ') return `the ${midSentence(e.title)} is due ${day}`;
  return `${e.title} is ${day}`;
}

function clause({ event: e, start }: Ranked, now: number, day: string): string {
  if (isUntimed(e)) return untimedClause(e, day);
  const past = start <= now;
  const at = `at ${formatTime(start)}`;
  switch (e.category) {
    case 'sports': {
      const [present, done] = GAME_VERBS[e.subcategory] ?? KICKOFF;
      return `${e.entities.join(' and ')} ${past ? done : present} ${at}`;
    }
    case 'econ': {
      if (e.subcategory === 'FOMC') return `the Fed ${past ? 'decided' : 'decides'} ${at}`;
      const lands = e.title.endsWith('s') ? 'land' : 'lands';
      return `the ${midSentence(e.title)} ${past ? 'landed' : lands} ${at}`;
    }
    case 'launch': {
      const name = e.title.replace(/ flight \d+$/, '');
      return `${name} ${past ? 'launched' : 'launches'} ${at}`;
    }
    case 'motorsport':
      return `the ${e.title} ${past ? 'started' : 'starts'} ${at}`;
    case 'earnings': {
      const when = e.meta.when === 'bmo' ? 'before the open' : 'after the close';
      return `${e.title} ${past ? 'reported' : 'reports'} ${when}`;
    }
  }
}

/** Shown when nothing on the day is big enough for the sentence. */
export function quietSentence(day: string, next: { label: string; event: Ranked } | null): string {
  const lead = `Nothing big ${day}.`;
  if (!next) return lead;
  const { event: e, start } = next.event;
  const teamless = e.category === 'sports' && !e.entities.length;
  const article = e.category === 'econ' || e.category === 'motorsport' || teamless ? 'the ' : '';
  const title = e.category === 'econ' ? midSentence(e.title) : e.title;
  const when = isUntimed(e) ? '' : ` at ${formatTime(start)}`;
  return `${lead} ${next.label} has ${article}${title}${when}.`;
}

export interface Clause {
  id: string;
  text: string;
  /** Punctuation and joining words that follow the tappable part. */
  tail: string;
}

export function daySentence(heroes: Ranked[], now: number, day = 'today'): Clause[] {
  return heroes.map((hero, i) => {
    const text = clause(hero, now, day);
    const left = heroes.length - 1 - i;
    return {
      id: hero.event.id,
      text: i === 0 ? capitalize(text) : text,
      tail: left === 0 ? '.' : left > 1 ? ', ' : heroes.length > 2 ? ', and ' : ' and ',
    };
  });
}

/** Fewer games than this are not worth a line of their own. */
const SLATE = 4;

/**
 * The line under the sentence: the biggest set of games it leaves out, e.g.
 * "Plus 12 more NFL games from 1:00." `id` is the first of them.
 */
export function slateNote(ranked: Ranked[]): { id: string; text: string } | null {
  const leagues = new Map<string, Ranked[]>();
  for (const r of ranked) {
    if (r.tier === 1 || r.event.category !== 'sports' || isUntimed(r.event)) continue;
    const games = leagues.get(r.event.subcategory);
    if (games) games.push(r);
    else leagues.set(r.event.subcategory, [r]);
  }
  const [league, games] = [...leagues].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (!league || !games || games.length < SLATE) return null;
  const first = games.reduce((a, b) => (b.start < a.start ? b : a));
  const more = ranked.some((r) => r.tier === 1 && r.event.subcategory === league);
  const lead = more ? `Plus ${games.length} more` : `Also ${games.length}`;
  return { id: first.event.id, text: `${lead} ${league} ${nounFor(games, league, 'sports')} from ${formatTime(first.start)}.` };
}

/** What "more like this" refers to, e.g. "NBA games". */
export function likeName(key: string): string {
  const [category, name = ''] = key.split(/:(.*)/);
  if (category === 'econ') return name;
  if (category === 'earnings') return `${name} earnings`;
  return `${name} ${LEAGUE_NOUNS[name] ?? NOUNS[category as Category]}`;
}

/** What the current choice does, under the Less, Normal, More control. */
export function ratingNote(rating: Rating, followsTeam: boolean): string {
  if (rating === 'more') return 'These rank higher for you.';
  if (rating === null) return 'These are ranked as usual.';
  return followsTeam ? 'These rank lower, except teams you follow.' : 'These rank lower for you.';
}

/** A followed team, league or category. */
export function followName(key: string): string {
  const [kind, ...rest] = key.split(':');
  if (kind === 'category') return CATEGORY_NAMES[rest[0] as Category];
  return rest.at(-1)!;
}

/* The "why is this here?" detail. */

export const sourceName = (source: string): string => SOURCE_NAMES[source] ?? source;

const TIER_NAMES: Record<Tier, string> = {
  1: 'Headline of the day',
  2: 'Full row',
  3: 'Short row',
  4: 'Low enough to be grouped',
};

const REASONS: Record<Adjustment['reason'], (key: string) => string> = {
  team: (key) => `You follow the ${followName(key)}`,
  topic: (key) => `You follow ${followName(key)}`,
  more: (key) => `You asked for more ${likeName(key)}`,
  less: (key) => `You asked for fewer ${likeName(key)}`,
};

export function explain(item: Ranked, personal: Adjustment[], now: number): { lines: [string, string][]; shown: string } {
  const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
  const lines: [string, string][] = [
    [`Importance from ${sourceName(item.event.source)}`, String(item.event.importance_base)],
    ...personal.map((a): [string, string] => [REASONS[a.reason](a.key), signed(a.points)]),
  ];
  if (isSoon(item.event, now)) lines.push(['Starts within two hours', signed(SOON_POINTS)]);
  const total = item.weight + (isSoon(item.event, now) ? SOON_POINTS : 0);
  lines.push(['Score', String(total)]);
  return { lines, shown: TIER_NAMES[item.tier] };
}

export const likeLabel = (e: OneCalEvent): string => likeName(likeKey(e));

/* Freshness. */

/** Older than this and the scheduled fetch has clearly stopped. */
const OLD_MS = 12 * 3_600_000;

function age(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return 'less than an hour ago';
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

const list = new Intl.ListFormat('en-US');

/** Null when everything is fresh. `offline` means this is the copy kept on the device. */
export function freshnessNotice(sources: SourceStatus[], generatedAt: string, now: number, offline = false): string | null {
  if (offline) return `You're offline. Updated ${age(now - Date.parse(generatedAt))}.`;
  const stale = sources.filter((s) => s.stale);
  if (!stale.length) {
    const old = now - Date.parse(generatedAt);
    return old > OLD_MS ? `Last updated ${age(old)}.` : null;
  }
  const names = list.format(stale.map((s) => SOURCE_SUBJECTS[s.id] ?? s.id));
  const text = `${capitalize(names)} couldn't be refreshed.`;
  const times = stale.flatMap((s) => (s.fetched_at ? [Date.parse(s.fetched_at)] : []));
  return times.length ? `${text} Showing what was there ${age(now - Math.min(...times))}.` : text;
}

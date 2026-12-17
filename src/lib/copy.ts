/** Every generated phrase on the page. */
import type { Category, OneCalEvent } from '../schema/event.ts';
import { formatTime } from './dates.ts';
import type { Ranked } from './rank.ts';
import type { Cluster, Part } from './timeline.ts';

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
};

/** Headings for days other than today, where "this" and "tonight" would be wrong. */
export const OTHER_DAY_PART_NAMES: Record<Part, string> = {
  live: 'On now',
  overnight: 'Overnight',
  morning: 'Morning',
  afternoon: 'Afternoon',
  tonight: 'Evening',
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

export function clusterTitle(c: Cluster): string {
  const soccer = c.items.every((r) => r.event.title.includes(' v '));
  const noun = soccer ? 'matches' : NOUNS[c.category];
  const count = `${c.items.length}${c.more ? ' more' : ''} ${noun}`;
  return c.subcategory ? `${c.subcategory}, ${count}` : count;
}

export function eventDetail(e: OneCalEvent): string | undefined {
  if (e.category === 'econ') {
    const impact = e.meta.impact === 'high' ? 'High impact. ' : '';
    return e.meta.previous ? `${impact}${e.meta.previous}` : impact.trim() || undefined;
  }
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

function clause({ event: e, start }: Ranked, now: number): string {
  const past = start <= now;
  const at = `at ${formatTime(start)}`;
  const timed = e.time_precision === 'exact' || e.time_precision === 'hour';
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
      return timed ? `${name} ${past ? 'launched' : 'launches'} ${at}` : `${name} may launch today`;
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
  const article = e.category === 'econ' || e.category === 'motorsport' ? 'the ' : '';
  const title = e.category === 'econ' ? midSentence(e.title) : e.title;
  const when = e.time_precision === 'tbd' ? '' : ` at ${formatTime(start)}`;
  return `${lead} ${next.label} has ${article}${title}${when}.`;
}

export interface Clause {
  id: string;
  text: string;
  /** Punctuation and joining words that follow the tappable part. */
  tail: string;
}

export function daySentence(heroes: Ranked[], now: number): Clause[] {
  return heroes.map((hero, i) => {
    const text = clause(hero, now);
    const left = heroes.length - 1 - i;
    return {
      id: hero.event.id,
      text: i === 0 ? capitalize(text) : text,
      tail: left === 0 ? '.' : left > 1 ? ', ' : heroes.length > 2 ? ', and ' : ' and ',
    };
  });
}

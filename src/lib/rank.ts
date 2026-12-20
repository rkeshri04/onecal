import type { LiveScore, OneCalEvent } from '../schema/event.ts';
import { adjustments, NO_PREFS, type Prefs } from './prefs.ts';
import { isUntimed, startMs } from './timing.ts';

/** 1 hero, 2 standard, 3 compact, 4 may be clustered. */
export type Tier = 1 | 2 | 3 | 4;

export interface Ranked {
  event: OneCalEvent;
  start: number;
  /** Importance plus the reader's preferences. It doesn't change with the clock. */
  weight: number;
  /** Weight plus the proximity bump. */
  score: number;
  tier: Tier;
  /** The score, once the game has started. */
  live?: LiveScore;
}

export const SOON_POINTS = 10;
const SOON_MS = 2 * 3_600_000;
const QUOTA = { hero: 3, standard: 7, compact: 6 };
const FLOOR = { hero: 50, standard: 50, compact: 35 };
/** From here a game is a headline in its own right; below it, one stands in for its whole league. */
const BIG = 70;

export const isSoon = (e: OneCalEvent, now: number): boolean => {
  const until = startMs(e) - now;
  return !isUntimed(e) && until >= 0 && until <= SOON_MS;
};

/**
 * score = importance_base + followed or liked boost − disliked penalty + proximity bump.
 * Muted categories are left out altogether. Heroes ignore the bump, so the day sentence
 * doesn't change as the clock moves. A followed team's game is always at least tier 2.
 */
export function rankDay(events: OneCalEvent[], now: number, prefs: Prefs = NO_PREFS): Ranked[] {
  const followedTeam = new Set<Ranked>();
  const ranked: Ranked[] = [];
  for (const event of events) {
    if (prefs.muted.includes(event.category)) continue;
    const personal = adjustments(event, prefs);
    const weight = personal.reduce((sum, a) => sum + a.points, event.importance_base);
    const score = weight + (isSoon(event, now) ? SOON_POINTS : 0);
    const item: Ranked = { event, start: startMs(event), weight, score, tier: 4 };
    if (personal.some((a) => a.reason === 'team')) followedTeam.add(item);
    ranked.push(item);
  }

  const byWeight = [...ranked].sort((a, b) => b.weight - a.weight || a.start - b.start);
  const headlined = new Set<string>();
  for (const r of byWeight) {
    if (headlined.size === QUOTA.hero || r.weight < FLOOR.hero) break;
    // Games are interchangeable in a way that two economic releases aren't.
    const league = r.event.category === 'sports' ? r.event.subcategory : r.event.id;
    if (r.weight < BIG && headlined.has(league)) continue;
    r.tier = 1;
    // Big events each take a place, even from the same league.
    headlined.add(headlined.has(league) ? r.event.id : league);
  }

  let standard = 0;
  let compact = 0;
  for (const r of [...ranked].sort((a, b) => b.score - a.score || a.start - b.start)) {
    if (r.tier === 1) continue;
    if (followedTeam.has(r) || (r.score >= FLOOR.standard && standard < QUOTA.standard)) {
      r.tier = 2;
      standard++;
    } else if (r.score >= FLOOR.compact && compact < QUOTA.compact) {
      r.tier = 3;
      compact++;
    }
  }

  return ranked.sort((a, b) => a.start - b.start || b.score - a.score);
}

export const topEvents = (ranked: Ranked[], count: number): Ranked[] =>
  [...ranked]
    .sort((a, b) => b.weight - a.weight || a.start - b.start)
    .slice(0, count)
    .sort((a, b) => a.start - b.start);

/** Which games to ask about, and which answers to believe. */
import type { LiveScore, OneCalEvent } from '../schema/event.ts';
import type { Ranked } from './rank.ts';
import { startMs } from './timing.ts';

/** No game runs longer than this, delays included. */
const LIVE_WINDOW_MS = 8 * 3_600_000;
/** Far enough back to cover all of yesterday, the earliest day the page shows. */
export const HISTORY_MS = 48 * 3_600_000;
/** A running score not confirmed for this long is no longer shown. */
const STALE_MS = 2 * 60_000;

export interface Seen {
  score: LiveScore;
  /** When it was last received. */
  at: number;
}

/** Leagues with a game that started at least `minAge` and less than `maxAge` ago. */
function leaguesStarted(events: OneCalEvent[], now: number, minAge: number, maxAge: number): string[] {
  const leagues = new Set<string>();
  for (const e of events) {
    const age = now - startMs(e);
    if (e.source === 'espn' && age >= minAge && age < maxAge) leagues.add(e.subcategory);
  }
  return [...leagues].sort();
}

/**
 * Leagues to keep polling: a game could be running and has no final score yet. Both this and
 * `pastLeagues` depend only on the schedule, so the requests say nothing about the reader.
 */
export const leaguesToWatch = (events: OneCalEvent[], seen: ReadonlyMap<string, Seen>, now: number): string[] =>
  leaguesStarted(
    events.filter((e) => seen.get(e.id)?.score.state !== 'final'),
    now,
    0,
    LIVE_WINDOW_MS,
  );

/** Leagues with games long over, whose results need asking for only once. */
export const pastLeagues = (events: OneCalEvent[], now: number): string[] =>
  leaguesStarted(events, now, LIVE_WINDOW_MS, HISTORY_MS);

export function currentScores(seen: ReadonlyMap<string, Seen>, now: number): Map<string, LiveScore> {
  const scores = new Map<string, LiveScore>();
  for (const [id, { score, at }] of seen) {
    if (score.state === 'final' || now - at < STALE_MS) scores.set(id, score);
  }
  return scores;
}

export const withScores = (ranked: Ranked[], scores: ReadonlyMap<string, LiveScore>): Ranked[] =>
  ranked.map((r) => {
    const live = scores.get(r.event.id);
    return live ? { ...r, live } : r;
  });

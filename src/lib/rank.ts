import type { OneCalEvent } from '../schema/event.ts';

/** 1 hero, 2 standard, 3 compact, 4 may be clustered. */
export type Tier = 1 | 2 | 3 | 4;

export interface Ranked {
  event: OneCalEvent;
  start: number;
  score: number;
  tier: Tier;
}

const SOON_MS = 2 * 3_600_000;
const QUOTA = { hero: 3, standard: 7, compact: 6 };
const FLOOR = { hero: 70, standard: 50, compact: 35 };

/**
 * score = importance_base + proximity bump (starting within 2h).
 * Heroes come from importance alone so the day sentence doesn't change as the clock moves.
 * Followed-team and muted-category modifiers are not built yet.
 */
export function rankDay(events: OneCalEvent[], now: number): Ranked[] {
  const ranked: Ranked[] = events.map((event) => {
    const start = Date.parse(event.start_utc);
    const soon = start >= now && start - now <= SOON_MS;
    return { event, start, score: event.importance_base + (soon ? 10 : 0), tier: 4 };
  });

  const byImportance = [...ranked].sort(
    (a, b) => b.event.importance_base - a.event.importance_base || a.start - b.start,
  );
  for (const r of byImportance.slice(0, QUOTA.hero)) {
    if (r.event.importance_base >= FLOOR.hero) r.tier = 1;
  }

  let standard = 0;
  let compact = 0;
  for (const r of [...ranked].sort((a, b) => b.score - a.score || a.start - b.start)) {
    if (r.tier === 1) continue;
    if (r.score >= FLOOR.standard && standard < QUOTA.standard) {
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
    .sort((a, b) => b.event.importance_base - a.event.importance_base || a.start - b.start)
    .slice(0, count)
    .sort((a, b) => a.start - b.start);

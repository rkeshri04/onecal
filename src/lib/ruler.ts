import type { Category } from '../schema/event.ts';
import { dayFraction } from './dates.ts';
import type { Entry } from './timeline.ts';
import { isUntimed } from './timing.ts';

export interface Mark {
  id: string;
  category: Category;
  /** Picks the glyph. Unused for clusters. */
  league: string;
  /** 0–1 down the day. */
  at: number;
  /** Clusters draw as a short bar. */
  cluster: boolean;
  lane: number;
}

const LANES = 3;
/** Marks closer than this (25 minutes) would overlap, so they move to another lane. */
const GAP = 25 / 1440;

export function rulerMarks(entries: Entry[]): Mark[] {
  const free = new Array<number>(LANES).fill(0);
  return entries
    .filter((e) => !isUntimed(e.kind === 'event' ? e.event : e.items[0]!.event))
    .sort((a, b) => a.start - b.start)
    .map((e) => {
      const at = dayFraction(e.start);
      const lane = Math.max(0, free.findIndex((until) => until <= at));
      free[lane] = at + GAP;
      return {
        id: e.id,
        category: e.kind === 'cluster' ? e.category : e.event.category,
        league: e.kind === 'cluster' ? e.subcategory : e.event.subcategory,
        at,
        lane,
        cluster: e.kind === 'cluster',
      };
    });
}

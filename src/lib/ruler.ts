import type { Category } from '../schema/event.ts';
import { dayFraction } from './dates.ts';
import { sportOf } from './sport.ts';
import type { Entry } from './timeline.ts';
import { isUntimed } from './timing.ts';

export interface Mark {
  /** The first entry at this spot, which a click jumps to. */
  id: string;
  /** Every entry the mark stands for. */
  ids: string[];
  category: Category;
  /** Picks the glyph. Unused for clusters. */
  league: string;
  /** 0–1 down the day. */
  at: number;
  /** Clusters draw as a short bar. */
  cluster: boolean;
  lane: number;
}

const LANES = [0, 1, 2];
/** Marks closer than this would touch, even on a short window. */
export const MARK_GAP = 35 / 1440;

/**
 * Places marks so that none overlap. Nearby entries with the same glyph share one mark,
 * and so does anything that arrives when every lane is taken.
 */
export function rulerMarks(entries: Entry[]): Mark[] {
  const marks: (Mark & { glyph: string })[] = [];
  const timed = entries.filter((e) => !isUntimed(e.kind === 'event' ? e.event : e.items[0]!.event));

  for (const e of timed.sort((a, b) => a.start - b.start)) {
    const at = dayFraction(e.start);
    const cluster = e.kind === 'cluster';
    const category = e.kind === 'cluster' ? e.category : e.event.category;
    const league = e.kind === 'cluster' ? e.subcategory : e.event.subcategory;
    const glyph = cluster ? `bar:${category}` : (sportOf(league) ?? category);

    const near = marks.filter((m) => at - m.at < MARK_GAP);
    const lane = LANES.find((l) => !near.some((m) => m.lane === l));
    const host = near.find((m) => m.glyph === glyph) ?? (lane === undefined ? near.at(-1) : undefined);
    if (host) host.ids.push(e.id);
    else marks.push({ id: e.id, ids: [e.id], category, league, glyph, at, lane: lane!, cluster });
  }
  return marks;
}

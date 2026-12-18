/** Testing switches, e.g. ?fixture=insane&at=17:30. */
import { FIXTURES, type FixtureName } from './fixture-names.ts';

export interface Params {
  /** Null shows the fetched events. */
  fixture: FixtureName | null;
  /** Added to the real clock so `at` can pretend it is another time of day. */
  clockOffset: number;
}

export function readParams(search: string, now = new Date()): Params {
  const query = new URLSearchParams(search);
  const fixture = FIXTURES.find((f) => f === query.get('fixture')) ?? null;
  const at = /^(\d{1,2}):(\d{2})$/.exec(query.get('at') ?? '');
  const clockOffset = at ? new Date(now).setHours(Number(at[1]), Number(at[2]), 0, 0) - now.getTime() : 0;
  return { fixture, clockOffset };
}

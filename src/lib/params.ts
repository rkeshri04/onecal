/** What the address asks for: a day link, and testing switches such as ?fixture=insane&at=17:30. */
import { parseDayPath } from './day-link.ts';
import { FIXTURES, type FixtureName } from './fixture-names.ts';

export interface Params {
  /** Null shows the fetched events. */
  fixture: FixtureName | null;
  /** Added to the real clock so `at` can pretend it is another time of day. */
  clockOffset: number;
  /** The linked day, or null for today. */
  day: Date | null;
}

export function readParams({ search, pathname }: { search: string; pathname: string }, now = new Date()): Params {
  const query = new URLSearchParams(search);
  const fixture = FIXTURES.find((f) => f === query.get('fixture')) ?? null;
  const at = /^(\d{1,2}):(\d{2})$/.exec(query.get('at') ?? '');
  const clockOffset = at ? new Date(now).setHours(Number(at[1]), Number(at[2]), 0, 0) - now.getTime() : 0;
  return { fixture, clockOffset, day: parseDayPath(pathname) };
}

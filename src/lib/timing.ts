/** Where an event sits in the local day. */
import type { OneCalEvent } from '../schema/event.ts';
import { dayKey } from './dates.ts';

/** The source knows the date but not the time. */
export const isUntimed = (e: OneCalEvent): boolean => e.time_precision === 'day' || e.time_precision === 'tbd';

/** The local day an event belongs to. A date without a time is never moved by the time zone. */
export const eventDayKey = (e: OneCalEvent): string =>
  isUntimed(e) ? e.start_utc.slice(0, 10) : dayKey(new Date(e.start_utc));

/** Sort position. Untimed events go to the end of their day, so they don't finish early. */
export function startMs(e: OneCalEvent): number {
  if (!isUntimed(e)) return Date.parse(e.start_utc);
  return new Date(`${e.start_utc.slice(0, 10)}T23:59:00`).getTime();
}

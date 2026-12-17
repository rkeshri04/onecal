import type { EventFile, OneCalEvent } from '../schema/event.ts';
import { addDays, dayKey, daysBetween } from './dates.ts';

export type EventsByDay = Map<string, OneCalEvent[]>;

/** Moves fixture dates so their anchor is the real today, keeping local wall-clock times. */
export function bucketByDay({ anchor, events }: EventFile, today: Date): EventsByDay {
  const shift = daysBetween(new Date(`${anchor}T00:00:00`), today);
  const days: EventsByDay = new Map();
  for (const event of events) {
    const start = addDays(new Date(event.start_utc), shift);
    const key = dayKey(start);
    const list = days.get(key) ?? [];
    list.push({ ...event, start_utc: start.toISOString() });
    days.set(key, list);
  }
  return days;
}

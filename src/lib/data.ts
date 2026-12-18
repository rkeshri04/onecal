import type { OneCalEvent } from '../schema/event.ts';
import { addDays, daysBetween } from './dates.ts';
import { eventDayKey } from './timing.ts';

export type EventsByDay = Map<string, OneCalEvent[]>;

export function bucketByDay(events: OneCalEvent[]): EventsByDay {
  const days: EventsByDay = new Map();
  for (const event of events) {
    const key = eventDayKey(event);
    const list = days.get(key);
    if (list) list.push(event);
    else days.set(key, [event]);
  }
  return days;
}

/** Moves fixture dates so their anchor is the real today, keeping local wall-clock times. */
export function shiftToToday(events: OneCalEvent[], anchor: string, today: Date): OneCalEvent[] {
  const shift = daysBetween(new Date(`${anchor}T00:00:00`), today);
  return events.map((e) => ({ ...e, start_utc: addDays(new Date(e.start_utc), shift).toISOString() }));
}

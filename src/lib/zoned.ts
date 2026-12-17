/** Wall-clock time in a named zone, as a UTC instant. */
export const EASTERN = 'America/New_York';

const formats = new Map<string, Intl.DateTimeFormat>();

/** How far the zone's wall clock is ahead of UTC at an instant, in ms. */
function offsetAt(ms: number, zone: string): number {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formats.set(zone, format);
  }
  const p = Object.fromEntries(format.formatToParts(ms).map((part) => [part.type, Number(part.value)]));
  return Date.UTC(p['year']!, p['month']! - 1, p['day'], p['hour'], p['minute'], p['second']) - ms;
}

/** `month` is 1 to 12. */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, zone = EASTERN): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  // The second pass corrects a first guess that landed on the far side of a DST change.
  const guess = wall - offsetAt(wall, zone);
  return new Date(wall - offsetAt(guess, zone));
}

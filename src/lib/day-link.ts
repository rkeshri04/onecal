/** Share links to one day, e.g. /2027-03-14. The date is read in the reader's own zone. */
import { dayKey } from './dates.ts';

export const dayPath = (date: Date): string => `/${dayKey(date)}`;

/** The day a path names, or null if it isn't a day link or the date doesn't exist. */
export function parseDayPath(pathname: string): Date | null {
  const m = /^\/(\d{4})-(\d{2})-(\d{2})\/?$/.exec(pathname);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dayKey(date) === `${m[1]}-${m[2]}-${m[3]}` ? date : null;
}

/** Whether the app has something to show here: today, or a day link. */
export const isAppPath = (pathname: string): boolean =>
  pathname === '/' || pathname === '/index.html' || parseDayPath(pathname) !== null;

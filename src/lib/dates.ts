/** Calendar helpers. Everything here works in the device's time zone. */
const DAY_MS = 86_400_000;

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, n: number): Date => {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
};

export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Whole calendar days from `a` to `b`, unaffected by DST. */
export const daysBetween = (a: Date, b: Date): number =>
  Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      DAY_MS,
  );

/** Position of an instant within its local day, 0 to 1. */
export const dayFraction = (ms: number): number => {
  const d = new Date(ms);
  return (d.getHours() * 60 + d.getMinutes()) / 1440;
};

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const longDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const weekdayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long' });

/** "8:30" without AM/PM: the section headings carry that. Respects 24-hour locales. */
export const formatTime = (ms: number): string =>
  clock
    .formatToParts(ms)
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();

export const formatFullTime = (ms: number): string => clock.format(ms);
export const formatLongDay = (d: Date): string => longDay.format(d);
export const formatWeekday = (d: Date): string => weekday.format(d);
export const formatWeekdayLong = (d: Date): string => weekdayLong.format(d);

export const formatDuration = (ms: number, withSeconds = false): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const parts = [h ? `${h}h` : '', `${m}m`, withSeconds ? `${total % 60}s` : ''];
  return parts.filter(Boolean).join(' ');
};

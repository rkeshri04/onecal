/** Nasdaq's undocumented earnings calendar. Everything that depends on its shape stays in this file. */
import { z } from 'zod';
import { zonedToUtc } from '../lib/zoned.ts';
import type { Adapter } from './types.ts';

const API = 'https://api.nasdaq.com/api/calendar/earnings';

const response = z.object({
  data: z.object({
    /** Null on a day with no reports. */
    rows: z
      .array(z.object({ symbol: z.string(), name: z.string(), time: z.string(), marketCap: z.string() }))
      .nullable()
      .default([]),
  }),
});

/** Only companies most readers would know are listed. */
const PROMINENT_CAP = 50e9;
const IMPORTANCE: [cap: number, importance: number][] = [
  [1e12, 80],
  [500e9, 70],
  [200e9, 58],
  [0, 46],
];

/** Eastern wall time used for each reporting slot. */
const SLOTS = {
  'time-pre-market': { when: 'bmo', hour: 8, minute: 0 },
  'time-after-hours': { when: 'amc', hour: 16, minute: 5 },
} as const;

const shortName = (name: string): string =>
  name
    .replace(/\s*\(The\)/i, '')
    .replace(/(?:[,\s]+(?:& Co|Inc|Incorporated|Corporation|Corp|Company|Co|plc|Ltd|Limited|N\.V|S\.A|AG|SE)\.?)+\s*$/i, '');

/** Weekdays in the window, as YYYY-MM-DD. */
function weekdays(from: Date, to: Date): string[] {
  const out: string[] = [];
  for (let ms = from.getTime(); ms < to.getTime(); ms += 86_400_000) {
    const day = new Date(ms);
    if (day.getUTCDay() % 6) out.push(day.toISOString().slice(0, 10));
  }
  return out;
}

export const nasdaq: Adapter = {
  id: 'nasdaq',
  async run({ from, to, getText, fetchedAt }) {
    const events = [];
    // One date at a time, to go easy on an endpoint nobody promised us.
    for (const date of weekdays(from, to)) {
      const body = await getText(`${API}?date=${date}`, { ttlMinutes: 360 });
      for (const row of response.parse(JSON.parse(body)).data.rows ?? []) {
        const cap = Number(row.marketCap.replace(/[$,]/g, ''));
        if (!(cap >= PROMINENT_CAP)) continue;
        const slot = SLOTS[row.time as keyof typeof SLOTS];
        const [year, month, day] = date.split('-').map(Number) as [number, number, number];
        events.push({
          id: `nasdaq-${row.symbol}-${date}`,
          category: 'earnings' as const,
          subcategory: 'Earnings',
          title: shortName(row.name),
          // Without a slot only the date is known; noon keeps it on that date.
          start_utc: slot ? zonedToUtc(year, month, day, slot.hour, slot.minute).toISOString() : `${date}T12:00:00.000Z`,
          time_precision: slot ? ('hour' as const) : ('day' as const),
          importance_base: IMPORTANCE.find(([floor]) => cap >= floor)![1],
          entities: [row.symbol],
          links: { source: `https://www.nasdaq.com/market-activity/stocks/${row.symbol.toLowerCase()}/earnings` },
          source: 'nasdaq',
          fetched_at: fetchedAt,
          meta: { ticker: row.symbol, ...(slot ? { when: slot.when } : {}) },
        });
      }
    }
    return events;
  },
};

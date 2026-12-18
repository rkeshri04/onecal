/** The Census Bureau publishes its release schedule only as an HTML table. */
import { zonedToUtc } from '../lib/zoned.ts';
import type { Adapter } from './types.ts';

const BASE = 'https://www.census.gov/economic-indicators/calendar-listview';
const PAGE = `${BASE}.html`;

type Rule = [match: RegExp, title: string, importance: number];

const RULES: Rule[] = [
  [/^Advance Monthly Sales for Retail/, 'Retail sales report', 72],
  [/^New Residential Construction/, 'Housing starts report', 56],
  [/^Advance Report on Durable Goods/, 'Durable goods orders', 55],
  [/^New Residential Sales/, 'New home sales', 50],
  [/^Advance Economic Indicators/, 'Advance trade and inventories', 45],
  [/^Construction Spending/, 'Construction spending', 34],
  [/^Full Report - Manufacturers/, 'Factory orders', 34],
];

/** Listed by BEA as well, which publishes it jointly. */
const DUPLICATE = /^U\.S\. International Trade in Goods/;

export interface Release {
  name: string;
  /** Eastern wall time: year, month, day, hour, minute. */
  at: [number, number, number, number, number];
}

const text = (html: string): string =>
  html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();

/** Each row has a name cell, then a date cell keyed `YYYYMMDDHHMM`. */
export function parseReleases(html: string): Release[] {
  const rows = html.matchAll(/<td[^>]*>\s*<a [^>]*>([\s\S]*?)<\/a>\s*<\/td>\s*<td sorttable_customkey="(\d{12})"/g);
  return [...rows].map(([, name = '', key = '']) => ({
    name: text(name),
    at: [0, 4, 6, 8, 10].map((from, i) => Number(key.slice(from, from + (i ? 2 : 4)))) as Release['at'],
  }));
}

export const census: Adapter = {
  id: 'census',
  async run({ from, getText, fetchedAt }) {
    const options = { ttlMinutes: 720 };
    const releases = parseReleases(await getText(PAGE, options));
    if (!releases.length) throw new Error('No releases found on the Census schedule page');
    // Late in the year the main page already shows next year's schedule.
    const year = from.getUTCFullYear();
    if (!releases.some((r) => r.at[0] === year)) {
      releases.push(...parseReleases(await getText(`${BASE}-${year}.html`, options)));
    }

    return releases
      .filter((r) => !DUPLICATE.test(r.name))
      .map(({ name, at }) => {
        const rule = RULES.find(([match]) => match.test(name));
        const title = rule?.[1] ?? name.replace(/\s*\(.*\)/, '');
        const importance = rule?.[2] ?? 25;
        const start = zonedToUtc(...at).toISOString();
        return {
          id: `census-${start}-${title}`,
          category: 'econ' as const,
          subcategory: 'Census',
          title,
          start_utc: start,
          time_precision: 'exact' as const,
          importance_base: importance,
          entities: [],
          links: { source: PAGE },
          source: 'census',
          fetched_at: fetchedAt,
          meta: { impact: importance >= 70 ? ('high' as const) : importance >= 50 ? ('medium' as const) : ('low' as const) },
        };
      });
  },
};

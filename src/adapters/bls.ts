import { parseIcs, icsInstant } from '../lib/ics.ts';
import type { Adapter } from './types.ts';

const FEED = 'https://www.bls.gov/schedule/news_release/bls.ics';

type Rule = [match: RegExp, title: string, importance: number];

const RULES: Rule[] = [
  [/^Employment Situation(?! of)/, 'Jobs report', 92],
  [/^Consumer Price Index/, 'CPI report', 88],
  [/^Producer Price Index/, 'PPI report', 64],
  [/^Job Openings and Labor Turnover(?!.*State)/, 'Job openings report', 58],
  [/^Employment Cost Index/, 'Employment cost report', 56],
];

/**
 * BLS refuses anonymous bots. Its usage policy asks for a contact address in the
 * user agent, which the operator supplies through ONECAL_CONTACT.
 */
export const bls = (contact: string | undefined): Adapter => ({
  id: 'bls',
  async run({ getText, fetchedAt }) {
    const userAgent = contact ? `OneCal/0.1 (${contact})` : undefined;
    const entries = parseIcs(await getText(FEED, { ttlMinutes: 360, ...(userAgent ? { userAgent } : {}) }));
    if (!entries.length) throw new Error('BLS feed has no events');

    return entries.flatMap(({ SUMMARY, DTSTART, UID }) => {
      const start = DTSTART && icsInstant(DTSTART);
      if (!SUMMARY || !start) return [];
      const rule = RULES.find(([match]) => match.test(SUMMARY.value));
      const importance = rule?.[2] ?? 30;
      return {
        id: `bls-${UID?.value ?? `${start.toISOString()}-${SUMMARY.value}`}`,
        category: 'econ' as const,
        subcategory: 'BLS',
        title: rule?.[1] ?? SUMMARY.value,
        start_utc: start.toISOString(),
        time_precision: 'exact' as const,
        importance_base: importance,
        entities: [],
        links: { source: 'https://www.bls.gov/schedule/news_release/' },
        source: 'bls',
        fetched_at: fetchedAt,
        meta: { impact: importance >= 75 ? ('high' as const) : importance >= 50 ? ('medium' as const) : ('low' as const) },
      };
    });
  },
});

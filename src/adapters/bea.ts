import { parseIcs, icsInstant } from '../lib/ics.ts';
import type { Adapter } from './types.ts';

const FEED = 'https://www.bea.gov/news/schedule/ics';

type Rule = [match: RegExp, title: string, importance: number];

/** First match wins. Anything else keeps the feed's name, without its reference period. */
const RULES: Rule[] = [
  [/^(GDP|Gross Domestic Product) \(Advance/, 'GDP report', 85],
  [/^(GDP|Gross Domestic Product)( \(|,)/, 'GDP report', 68],
  [/^Personal Income and Outlays/, 'PCE inflation report', 80],
  [/^U\.S\. International Trade in Goods and Services/, 'Trade report', 52],
];

export const bea: Adapter = {
  id: 'bea',
  async run({ getText, fetchedAt }) {
    const entries = parseIcs(await getText(FEED, { ttlMinutes: 360 }));
    if (!entries.length) throw new Error('BEA feed has no events');

    return entries.flatMap(({ SUMMARY, DTSTART, UID }) => {
      const start = DTSTART && icsInstant(DTSTART);
      if (!SUMMARY || !start) return [];
      const rule = RULES.find(([match]) => match.test(SUMMARY.value));
      const importance = rule?.[2] ?? 30;
      return {
        id: `bea-${UID?.value ?? start.toISOString()}`,
        category: 'econ' as const,
        subcategory: 'BEA',
        title: rule?.[1] ?? SUMMARY.value.split(/, (?=\d|January|February|March|April|May|June|July|August|September|October|November|December)/)[0]!,
        start_utc: start.toISOString(),
        time_precision: 'exact' as const,
        importance_base: importance,
        entities: [],
        links: { source: 'https://www.bea.gov/news/schedule' },
        source: 'bea',
        fetched_at: fetchedAt,
        meta: { impact: importance >= 75 ? ('high' as const) : importance >= 50 ? ('medium' as const) : ('low' as const) },
      };
    });
  },
};

import { zonedToUtc } from '../lib/zoned.ts';
import type { Adapter } from './types.ts';

const PAGE = 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface Meeting {
  year: number;
  month: number;
  day: number;
}

/**
 * The decision comes on a meeting's last day. A meeting that crosses months reads as
 * "Apr/May" and "30-1". Notation votes and unscheduled calls carry a note and are skipped.
 */
export function parseMeetings(html: string): Meeting[] {
  const meetings: Meeting[] = [];
  // Split on the year headings; each section then holds only that year's rows.
  const sections = html.split(/>(\d{4}) FOMC Meetings</);
  for (let i = 1; i < sections.length; i += 2) {
    const rows = sections[i + 1]!.matchAll(
      /fomc-meeting__month[^>]*><strong>([^<]+)<\/strong>[\s\S]*?fomc-meeting__date[^>]*>([^<]+)</g,
    );
    for (const [, months = '', dates = ''] of rows) {
      const range = /^\s*(?:\d{1,2}-)?(\d{1,2})\*?\s*$/.exec(dates);
      const month = MONTHS.indexOf(months.split('/').at(-1)!.trim().slice(0, 3)) + 1;
      if (range && month) meetings.push({ year: Number(sections[i]), month, day: Number(range[1]) });
    }
  }
  return meetings;
}

export const fomc: Adapter = {
  id: 'fomc',
  async run({ getText, fetchedAt }) {
    const meetings = parseMeetings(await getText(PAGE, { ttlMinutes: 720 }));
    if (!meetings.length) throw new Error('No meetings found on the FOMC calendar page');

    return meetings.map(({ year, month, day }) => ({
      id: `fomc-${year}-${month}-${day}`,
      category: 'econ',
      subcategory: 'FOMC',
      title: 'Fed rate decision',
      // Statements are released at 2:00 p.m. Eastern.
      start_utc: zonedToUtc(year, month, day, 14, 0).toISOString(),
      time_precision: 'exact',
      importance_base: 95,
      entities: [],
      links: { source: PAGE },
      source: 'fomc',
      fetched_at: fetchedAt,
      meta: { impact: 'high' },
    }));
  },
};

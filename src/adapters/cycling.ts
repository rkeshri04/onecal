/**
 * The three grand tours, from the stage table in each race's Wikipedia article.
 * No free cycling API exists; the tables share one layout, and rest days carry no stage number.
 */
import { z } from 'zod';
import type { Adapter } from './types.ts';

const API = 'https://en.wikipedia.org/w/api.php';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const RACES: [name: string, importance: number][] = [
  ['Tour de France', 58],
  ["Giro d'Italia", 48],
  ['Vuelta a España', 48],
];
/** The opening and closing stages draw more readers. */
const BOOKEND_BONUS = 14;

/** An article that doesn't exist yet comes back as an error, not as a 404. */
const response = z.union([
  z.object({ parse: z.object({ wikitext: z.string() }) }),
  z.object({ error: z.object({ code: z.literal('missingtitle') }) }),
]);

export interface Stage {
  number: string;
  month: number;
  day: number;
  route: string;
}

/** Drops references, templates and link targets, keeping what a reader would see. */
const plain = (wiki: string): string =>
  wiki
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** A table cell's text, without its leading `style="…" |`. */
const cell = (line: string): string => plain(line).replace(/^\|\s*(?:(?:style|align)=[^|]*\|)?\s*/, '');

export function parseStages(wikitext: string): Stage[] {
  const table = /Stage characteristics[\s\S]*?\n\|\}/.exec(wikitext)?.[0] ?? '';
  return table.split(/\n\|-[^\n]*/).flatMap((row) => {
    const lines = row.trim().split('\n');
    const head = lines.findIndex((line) => /^!\s*scope="?row/.test(line));
    if (head < 0) return [];
    const number = plain(lines[head]!).split('|').at(-1)!.trim();
    const date = /(\d{1,2}) ([A-Z][a-z]+)/.exec(cell(lines[head + 1] ?? ''));
    const month = date ? MONTHS.indexOf(date[2]!) + 1 : 0;
    if (!number || !date || !month) return [];
    return [{ number, month, day: Number(date[1]), route: cell(lines[head + 2] ?? '') }];
  });
}

export const cycling: Adapter = {
  id: 'cycling',
  async run({ from, getText, fetchedAt }) {
    const events = [];
    // This season's races, and next season's as their routes are announced.
    for (const year of [from.getUTCFullYear(), from.getUTCFullYear() + 1]) {
      for (const [race, importance] of RACES) {
        const page = `${year} ${race}`;
        const query = new URLSearchParams({ action: 'parse', page, prop: 'wikitext', format: 'json', formatversion: '2' });
        const body = response.parse(JSON.parse(await getText(`${API}?${query}`, { ttlMinutes: 1440 })));
        if (!('parse' in body)) continue;
        const stages = parseStages(body.parse.wikitext);
        for (const [i, { number, month, day, route }] of stages.entries()) {
          const name = number === 'P' ? 'prologue' : `stage ${number}`;
          events.push({
            id: `cycling-${year}-${race}-${number}`,
            category: 'sports' as const,
            subcategory: 'Cycling',
            title: `${race} ${name}`,
            // Start times aren't listed, so only the date is claimed.
            start_utc: new Date(Date.UTC(year, month - 1, day, 12)).toISOString(),
            time_precision: 'day' as const,
            importance_base: importance + (i === 0 || i === stages.length - 1 ? BOOKEND_BONUS : 0),
            entities: [],
            links: { source: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replaceAll(' ', '_'))}` },
            source: 'wikipedia',
            fetched_at: fetchedAt,
            meta: route ? { note: route } : {},
          });
        }
      }
    }
    if (!events.length) throw new Error('No stage tables found for any grand tour');
    return events;
  },
};

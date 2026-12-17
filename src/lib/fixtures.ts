/** Turns the hand-written fixture rows into normalized events. Build time only. */
import type { EventFile, OneCalEvent } from '../schema/event.ts';
import type { FixtureName } from './fixture-names.ts';


export type Row = (string | number | null)[];
export type FixtureDay = Partial<Record<OneCalEvent['category'], Record<string, Row[]>>>;

/** The date the fixtures call "today". The client shifts it to the real today. */
export const ANCHOR = '2026-12-20';
const ET_OFFSET = '-05:00';
const HOME_FIRST = new Set(['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1', 'EFL Championship', 'Eredivisie', 'Primeira Liga']);
const SOURCES: Record<string, string> = { sports: 'espn', launch: 'll2', motorsport: 'jolpica', earnings: 'nasdaq' };

function toEvent(
  category: OneCalEvent['category'],
  subcategory: string,
  row: Row,
  date: string,
  id: string,
): OneCalEvent {
  const [time, a, b, c, d, e] = row.map((v) => v ?? undefined) as (string | number | undefined)[];
  const base = {
    id,
    subcategory,
    start_utc: new Date(`${date}T${time}:00${ET_OFFSET}`).toISOString(),
    time_precision: 'exact' as const,
    source: SOURCES[category] ?? subcategory.toLowerCase(),
    fetched_at: `${ANCHOR}T00:00:00.000Z`,
    links: {},
    entities: [] as string[],
  };
  const text = (v: string | number | undefined): string => String(v ?? '');

  switch (category) {
    case 'sports':
      return {
        ...base,
        category,
        title: `${a} ${HOME_FIRST.has(subcategory) ? 'v' : 'at'} ${b}`,
        entities: [text(a), text(b)],
        importance_base: Number(c),
        meta: d ? { channel: text(d) } : {},
      };
    case 'econ':
      return {
        ...base,
        category,
        title: text(a),
        importance_base: Number(b),
        meta: { impact: c as 'high' | 'medium' | 'low', ...(d ? { previous: text(d) } : {}) },
      };
    case 'launch':
      return {
        ...base,
        category,
        title: text(a),
        importance_base: Number(b),
        time_precision: row[6] === 'tbd' ? 'tbd' : 'exact',
        links: e ? { watch: text(e) } : {},
        meta: { vehicle: text(c), pad: text(d) },
      };
    case 'motorsport':
      return { ...base, category, title: text(a), importance_base: Number(b), meta: { session: text(c) } };
    case 'earnings':
      return {
        ...base,
        category,
        title: text(a),
        entities: [text(b)],
        importance_base: Number(c),
        meta: { ticker: text(b), when: d as 'bmo' | 'amc' },
      };
  }
}

const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Eight days, yesterday through six ahead, with `today` on the anchor date. */
export function buildEventFile(today: FixtureName, days: Record<FixtureName, FixtureDay>): EventFile {
  const tomorrow: FixtureName = today === 'insane' ? 'normal' : 'insane';
  const plan: FixtureName[] = ['quiet', today, tomorrow, 'normal', 'quiet', 'normal', 'quiet', 'normal'];

  const events = plan.flatMap((name, i) => {
    const offset = i - 1;
    const date = shiftDate(ANCHOR, offset);
    let n = 0;
    return Object.entries(days[name]).flatMap(([category, groups]) =>
      Object.entries(groups).flatMap(([subcategory, rows]) =>
        rows.map((row) => toEvent(category as OneCalEvent['category'], subcategory, row, date, `${date}-${n++}`)),
      ),
    );
  });

  return { anchor: ANCHOR, events };
}

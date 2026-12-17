import { z } from 'zod';
import type { Adapter } from './types.ts';

const API = 'https://api.jolpi.ca/ergast/f1';

const slot = z.object({ date: z.string(), time: z.string().optional() });

const response = z.object({
  MRData: z.object({
    RaceTable: z.object({
      Races: z.array(
        z.object({
          season: z.string(),
          round: z.string(),
          raceName: z.string(),
          ...slot.shape,
          FirstPractice: slot.optional(),
          SecondPractice: slot.optional(),
          ThirdPractice: slot.optional(),
          SprintQualifying: slot.optional(),
          Sprint: slot.optional(),
          Qualifying: slot.optional(),
        }),
      ),
    }),
  }),
});

/** [key in the response, label on the page, title suffix, importance]. The race itself has no key. */
const SESSIONS = [
  ['FirstPractice', 'FP1', ' practice 1', 28],
  ['SecondPractice', 'FP2', ' practice 2', 28],
  ['ThirdPractice', 'FP3', ' practice 3', 30],
  ['SprintQualifying', 'Sprint quali', ' sprint qualifying', 48],
  ['Sprint', 'Sprint', ' sprint', 68],
  ['Qualifying', 'Quali', ' qualifying', 62],
  [null, 'Race', '', 86],
] as const;

export const jolpica: Adapter = {
  id: 'jolpica',
  async run({ from, getText, fetchedAt }) {
    // "current" is the running season; next year's calendar appears before it becomes current.
    const seasons = ['current', String(from.getUTCFullYear() + 1)];
    const races = [];
    for (const season of seasons) {
      const body = await getText(`${API}/${season}.json`, { ttlMinutes: 360 });
      races.push(...response.parse(JSON.parse(body)).MRData.RaceTable.Races);
    }
    if (!races.length) throw new Error('Jolpica returned no races');

    const sessions = new Map(
      races.flatMap((race) =>
        SESSIONS.flatMap(([key, session, suffix, importance]) => {
          const at = key ? race[key] : race;
          if (!at) return [];
          const id = `jolpica-${race.season}-${race.round}-${key ?? 'Race'}`;
          const event = {
            id,
            category: 'motorsport' as const,
            subcategory: 'F1',
            title: `${race.raceName}${suffix}`,
            start_utc: new Date(`${at.date}T${at.time ?? '12:00:00Z'}`).toISOString(),
            time_precision: at.time ? ('exact' as const) : ('day' as const),
            importance_base: importance,
            entities: [],
            links: {},
            source: 'jolpica',
            fetched_at: fetchedAt,
            meta: { session },
          };
          return [[id, event] as const];
        }),
      ),
    );
    return [...sessions.values()];
  },
};

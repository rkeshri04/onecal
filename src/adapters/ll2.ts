import { z } from 'zod';
import type { TimePrecision } from '../schema/event.ts';
import type { Adapter } from './types.ts';

const API = 'https://ll.thespacedevs.com/2.3.0/launches/';

const response = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      net: z.string(),
      net_precision: z.object({ name: z.string() }).nullable(),
      status: z.object({ abbrev: z.string() }),
      launch_service_provider: z.object({ name: z.string(), abbrev: z.string().nullish() }),
      rocket: z.object({ configuration: z.object({ name: z.string() }) }),
      pad: z.object({ location: z.object({ name: z.string() }) }),
      mission: z.object({ type: z.string().nullish() }).nullable(),
      vid_urls: z.array(z.object({ url: z.string() })).default([]),
    }),
  ),
});

type Launch = z.infer<typeof response>['results'][number];

/** Coarser precisions (month, quarter, year) give no day to show, so those are dropped. */
const PRECISION: Record<string, TimePrecision> = { Second: 'exact', Minute: 'exact', Hour: 'hour', Day: 'day' };

function importance({ rocket, mission, name, launch_service_provider: provider }: Launch): number {
  if (rocket.configuration.name === 'Starship') return 85;
  if (/crew|human/i.test(mission?.type ?? '') || /\bCrew-|Artemis/.test(name)) return 80;
  if (/Starlink/.test(name)) return 40;
  if (/SpaceX|Blue Origin|NASA|United Launch Alliance|Rocket Lab/.test(provider.name)) return 52;
  return 30;
}

/** "Falcon 9 Block 5 | Starlink Group 15-21" reads better as "Starlink batch". */
function title({ name, rocket }: Launch): string {
  const flight = /\((Starship) Flight (\d+)\)/.exec(name);
  if (flight) return `${flight[1]} flight ${flight[2]}`;
  const mission = name.split('|').at(-1)!.trim();
  if (mission.startsWith('Starlink')) return 'Starlink batch';
  return mission === 'Unknown Payload' ? `${rocket.configuration.name} launch` : mission;
}

export const ll2: Adapter = {
  id: 'll2',
  async run({ from, to, getText, fetchedAt }) {
    const query = new URLSearchParams({
      net__gte: from.toISOString(),
      net__lte: to.toISOString(),
      ordering: 'net',
      mode: 'detailed',
      limit: '100',
    });
    // One request per run; the hour of caching keeps reruns well inside 15 an hour.
    const { results } = response.parse(JSON.parse(await getText(`${API}?${query}`, { ttlMinutes: 60 })));

    return results.flatMap((launch) => {
      const precision = PRECISION[launch.net_precision?.name ?? ''];
      if (!precision) return [];
      const { name, abbrev } = launch.launch_service_provider;
      const watch = launch.vid_urls[0]?.url;
      return {
        id: `ll2-${launch.id}`,
        category: 'launch' as const,
        subcategory: name.length > 16 && abbrev ? abbrev : name,
        title: title(launch),
        start_utc: new Date(launch.net).toISOString(),
        time_precision: launch.status.abbrev === 'TBD' ? ('tbd' as const) : precision,
        importance_base: importance(launch),
        entities: [],
        links: watch?.startsWith('https://') ? { watch } : {},
        source: 'll2',
        fetched_at: fetchedAt,
        meta: {
          vehicle: launch.rocket.configuration.name,
          pad: launch.pad.location.name.split(',')[0]!.replace(/^SpaceX | SF[BS]$/g, ''),
        },
      };
    });
  },
};

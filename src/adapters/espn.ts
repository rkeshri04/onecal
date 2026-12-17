/** ESPN's undocumented scoreboard API. Everything that depends on its shape stays in this file. */
import { z } from 'zod';
import type { Adapter } from './types.ts';

const API = 'https://site.api.espn.com/apis/site/v2/sports';

const response = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      season: z.object({ type: z.number() }),
      status: z.object({ type: z.object({ name: z.string() }) }),
      links: z.array(z.object({ href: z.string() })).default([]),
      competitions: z
        .array(
          z.object({
            timeValid: z.boolean().default(true),
            broadcasts: z.array(z.object({ market: z.string(), names: z.array(z.string()) })).default([]),
            competitors: z.array(
              z.object({ homeAway: z.enum(['home', 'away']), team: z.object({ shortDisplayName: z.string() }) }),
            ),
          }),
        )
        .min(1),
    }),
  ),
});

interface Game {
  home: string;
  away: string;
  channel: string | undefined;
  /** ESPN's season type: 3 is the postseason in US leagues. */
  seasonType: number;
}

interface League {
  id: string;
  path: string;
  subcategory: string;
  /** Soccer is listed "Home v Away", US sports "Away at Home". */
  homeFirst?: boolean;
  importance: (game: Game) => number;
}

const NATIONAL_WINDOW = /ABC|NBC|ESPN|TNT|Prime|Netflix|Peacock/;
const BIG_SIX = new Set(['Arsenal', 'Chelsea', 'Liverpool', 'Man City', 'Man United', 'Tottenham', 'Spurs']);

export const LEAGUES: League[] = [
  {
    id: 'espn-nfl',
    path: 'football/nfl',
    subcategory: 'NFL',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 90 : NATIONAL_WINDOW.test(channel ?? '') ? 76 : 62),
  },
  {
    id: 'espn-nba',
    path: 'basketball/nba',
    subcategory: 'NBA',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 76 : NATIONAL_WINDOW.test(channel ?? '') ? 56 : 36),
  },
  {
    id: 'espn-epl',
    path: 'soccer/eng.1',
    subcategory: 'Premier League',
    homeFirst: true,
    importance: ({ home, away }) => [46, 60, 74][Number(BIG_SIX.has(home)) + Number(BIG_SIX.has(away))]!,
  },
];

/** The scoreboard takes one US date at a time; it rejects ranges. */
function dates(from: Date, to: Date): string[] {
  const out: string[] = [];
  for (let ms = from.getTime(); ms < to.getTime(); ms += 86_400_000) {
    out.push(new Date(ms).toISOString().slice(0, 10).replaceAll('-', ''));
  }
  return out;
}

export const espn = (league: League): Adapter => ({
  id: league.id,
  async run({ from, to, getText, fetchedAt }) {
    const events = [];
    // One at a time, to go easy on an endpoint nobody promised us.
    for (const date of dates(from, to)) {
      const url = `${API}/${league.path}/scoreboard?dates=${date}`;
      events.push(...response.parse(JSON.parse(await getText(url, { ttlMinutes: 60 }))).events);
    }

    return events.flatMap((event) => {
      const status = event.status.type.name;
      if (status === 'STATUS_POSTPONED' || status === 'STATUS_CANCELED') return [];
      const { competitors, broadcasts, timeValid } = event.competitions[0]!;
      const side = (at: 'home' | 'away') => competitors.find((c) => c.homeAway === at)?.team.shortDisplayName;
      const home = side('home');
      const away = side('away');
      if (!home || !away) return [];

      // Local and league-pass listings say little to most readers, so only national ones count.
      const channel = broadcasts.find((b) => b.market === 'national')?.names[0];
      const entities = league.homeFirst ? [home, away] : [away, home];
      const source = event.links[0]?.href;
      return {
        id: `espn-${event.id}`,
        category: 'sports' as const,
        subcategory: league.subcategory,
        title: entities.join(league.homeFirst ? ' v ' : ' at '),
        start_utc: new Date(event.date).toISOString(),
        time_precision: timeValid ? ('exact' as const) : ('tbd' as const),
        importance_base: league.importance({ home, away, channel, seasonType: event.season.type }),
        entities,
        links: source?.startsWith('https://') ? { source } : {},
        source: 'espn',
        fetched_at: fetchedAt,
        meta: channel ? { channel } : {},
      };
    });
  },
});

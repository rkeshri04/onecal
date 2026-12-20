/** ESPN's undocumented scoreboard API. Everything that depends on its shape stays in this file. */
import { z } from 'zod';
import type { LiveScore } from '../schema/event.ts';
import type { Adapter } from './types.ts';

const API = 'https://site.api.espn.com/apis/site/v2/sports';

const response = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      season: z.object({ type: z.number(), slug: z.string().optional() }),
      status: z.object({ type: z.object({ name: z.string() }) }),
      links: z.array(z.object({ href: z.string() })).default([]),
      competitions: z
        .array(
          z.object({
            timeValid: z.boolean().default(true),
            broadcasts: z.array(z.object({ market: z.string(), names: z.array(z.string()) })).default([]),
            notes: z.array(z.object({ headline: z.string().optional() })).default([]),
            competitors: z.array(
              z.object({
                homeAway: z.enum(['home', 'away']),
                team: z.object({ shortDisplayName: z.string() }),
                /** College polls: 1–25, or 99 for unranked. */
                curatedRank: z.object({ current: z.number() }).optional(),
              }),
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
  /** Soccer's round, e.g. "semifinals". */
  round: string;
  /** How many of the two teams are in the college top 25. */
  ranked: number;
  /** The postseason title, e.g. "World Series - Game 4". */
  note: string | undefined;
}

export interface League {
  id: string;
  path: string;
  subcategory: string;
  /** Extra scoreboard parameters. */
  query?: string;
  /** Soccer is listed "Home v Away", US sports "Away at Home". */
  homeFirst?: boolean;
  importance: (game: Game) => number;
}

const NATIONAL_WINDOW = /ABC|NBC|ESPN|TNT|Prime|Netflix|Peacock/;
/** A broadcast network, as opposed to a streaming package that carries every game. */
const NETWORK = /^(ABC|ESPN|FOX|Fox|TBS|TNT)$/;
/** Subscriptions that ESPN lists as national. Naming them tells the reader nothing. */
const PACKAGES = new Set(['MLB.TV', 'ESPN+', 'ESPN Unlmtd']);

const BIG_SIX = new Set(['Arsenal', 'Chelsea', 'Liverpool', 'Man City', 'Man Utd', 'Tottenham', 'Spurs']);
const BIG_EUROPE = new Set([
  'Arsenal', 'Atlético', 'Barcelona', 'Bayern', 'Chelsea', 'Dortmund', 'Inter Milan',
  'Juventus', 'Liverpool', 'Man City', 'Man Utd', 'PSG', 'Real Madrid',
]);
const KNOCKOUT = new Set(['knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals']);

/** Importance by how many of the two sides are in the set. */
const byClubs = (set: Set<string>, scale: [number, number, number], { home, away }: Game): number =>
  scale[Number(set.has(home)) + Number(set.has(away))]!;

export const LEAGUES: League[] = [
  {
    id: 'espn-nfl',
    path: 'football/nfl',
    subcategory: 'NFL',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 90 : NATIONAL_WINDOW.test(channel ?? '') ? 76 : 62),
  },
  {
    id: 'espn-ncaaf',
    path: 'football/college-football',
    subcategory: 'College football',
    // Every top-division game, not only the ranked ones.
    query: '&groups=80&limit=300',
    importance: ({ seasonType, note = '', ranked }) => {
      if (seasonType !== 3) return [26, 50, 72][ranked]!;
      if (/National Championship/i.test(note)) return 92;
      return /Playoff/i.test(note) ? 82 : 44;
    },
  },
  {
    id: 'espn-nba',
    path: 'basketball/nba',
    subcategory: 'NBA',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 76 : NATIONAL_WINDOW.test(channel ?? '') ? 56 : 36),
  },
  {
    id: 'espn-mlb',
    path: 'baseball/mlb',
    subcategory: 'MLB',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 78 : NETWORK.test(channel ?? '') ? 45 : 28),
  },
  {
    id: 'espn-nhl',
    path: 'hockey/nhl',
    subcategory: 'NHL',
    importance: ({ seasonType, channel }) => (seasonType === 3 ? 74 : NETWORK.test(channel ?? '') ? 46 : 30),
  },
  {
    id: 'espn-epl',
    path: 'soccer/eng.1',
    subcategory: 'Premier League',
    homeFirst: true,
    importance: (game) => byClubs(BIG_SIX, [46, 60, 74], game),
  },
  {
    id: 'espn-ucl',
    path: 'soccer/uefa.champions',
    subcategory: 'Champions League',
    homeFirst: true,
    importance: (game) => {
      if (game.round === 'final') return 90;
      return KNOCKOUT.has(game.round) ? 72 : byClubs(BIG_EUROPE, [44, 58, 74], game);
    },
  },
];

export const scoreboardUrl = (league: League, date: string): string =>
  `${API}/${league.path}/scoreboard?dates=${date}${league.query ?? ''}`;

/** Optional per-field parsing so a changed or null situation never drops the score. */
const optionalString = z.string().nullish().catch(undefined);
const optionalNumber = z.number().nullish().catch(undefined);
const situationSchema = z
  .object({
    possession: optionalString,
    downDistanceText: optionalString,
    shortDownDistanceText: optionalString,
    possessionText: optionalString,
    isRedZone: z.boolean().nullish().catch(undefined),
    balls: optionalNumber,
    strikes: optionalNumber,
    outs: optionalNumber,
    onFirst: z.unknown().optional(),
    onSecond: z.unknown().optional(),
    onThird: z.unknown().optional(),
  })
  .nullish()
  .catch(undefined);

const competitorScore = z.object({
  id: optionalString,
  homeAway: z.enum(['home', 'away']),
  score: z.string().optional(),
  team: z.object({ id: optionalString, shortDisplayName: optionalString }).nullish().catch(undefined),
});

/** Only what a score needs, so a change elsewhere in the response can't break it. */
const scoreboard = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      status: z.object({
        type: z.object({ state: z.enum(['pre', 'in', 'post']), completed: z.boolean(), shortDetail: z.string() }),
      }),
      competitions: z
        .array(z.object({ competitors: z.array(competitorScore), situation: situationSchema }))
        .min(1),
    }),
  ),
});

type ScoreCompetition = z.infer<typeof scoreboard>['events'][number]['competitions'][number];

const clean = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const isOccupied = (runner: unknown): boolean =>
  typeof runner === 'boolean' ? runner : typeof runner === 'object' && runner !== null;

function formatFootballSituation(competition: ScoreCompetition): string | undefined {
  const sit = competition.situation;
  if (!sit) return undefined;
  const possessionId = clean(sit.possession);
  const team = possessionId
    ? clean(
        competition.competitors.find((c) => c.id === possessionId || c.team?.id === possessionId)?.team
          ?.shortDisplayName,
      )
    : undefined;
  const full = clean(sit.downDistanceText);
  const short = clean(sit.shortDownDistanceText);
  const spot = clean(sit.possessionText);
  const down = full ?? (short && spot ? `${short} at ${spot}` : (short ?? spot));
  const parts = [team, down, sit.isRedZone ? 'red zone' : undefined].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join(', ') : undefined;
}

function formatBaseballSituation(competition: ScoreCompetition): string | undefined {
  const sit = competition.situation;
  if (!sit || (sit.outs != null && sit.outs >= 3)) return undefined;
  const parts: string[] = [];
  if (sit.balls != null && sit.strikes != null) parts.push(`${sit.balls}-${sit.strikes}`);
  if (sit.outs != null && sit.outs >= 0) parts.push(`${sit.outs} ${sit.outs === 1 ? 'out' : 'outs'}`);
  const bases = [
    isOccupied(sit.onFirst) ? '1st' : undefined,
    isOccupied(sit.onSecond) ? '2nd' : undefined,
    isOccupied(sit.onThird) ? '3rd' : undefined,
  ].filter((b): b is string => Boolean(b));
  if (bases.length === 3) parts.push('bases loaded');
  else if (bases.length === 2) parts.push(bases.join(' & '));
  else if (bases.length === 1) parts.push(`on ${bases[0]}`);
  return parts.length ? parts.join(', ') : undefined;
}

function formatSituation(league: League, competition: ScoreCompetition): string | undefined {
  if (league.id === 'espn-nfl' || league.id === 'espn-ncaaf') return formatFootballSituation(competition);
  if (league.id === 'espn-mlb') return formatBaseballSituation(competition);
  return undefined;
}

const STATUS_WORDS: Record<string, string> = {
  HT: 'Half time',
  FT: 'Final',
  AET: 'Final, after extra time',
  'FT-Pens': 'Final, on penalties',
};

/** Games under way or finished. Postponed ones end without being completed, so they are left out. */
export function parseScores(league: League, body: string): LiveScore[] {
  return scoreboard.parse(JSON.parse(body)).events.flatMap((event): LiveScore[] => {
    const { state, completed, shortDetail } = event.status.type;
    if (state === 'pre' || (state === 'post' && !completed)) return [];
    const competition = event.competitions[0]!;
    const side = (at: 'home' | 'away') => competition.competitors.find((c) => c.homeAway === at)?.score;
    const home = side('home');
    const away = side('away');
    if (home === undefined || away === undefined) return [];
    const status = STATUS_WORDS[shortDetail] ?? shortDetail.replace(' - ', ' in the ');
    const situation = state === 'in' && !/^Half/i.test(status) ? formatSituation(league, competition) : undefined;
    return [
      {
        id: `espn-${event.id}`,
        state: state === 'in' ? 'live' : 'final',
        scores: league.homeFirst ? [home, away] : [away, home],
        status,
        ...(situation ? { situation } : {}),
      },
    ];
  });
}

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
      events.push(...response.parse(JSON.parse(await getText(scoreboardUrl(league, date), { ttlMinutes: 60 }))).events);
    }

    return events.flatMap((event) => {
      const status = event.status.type.name;
      if (status === 'STATUS_POSTPONED' || status === 'STATUS_CANCELED') return [];
      const { competitors, broadcasts, notes, timeValid } = event.competitions[0]!;
      const side = (at: 'home' | 'away') => competitors.find((c) => c.homeAway === at)?.team.shortDisplayName;
      const home = side('home');
      const away = side('away');
      if (!home || !away) return [];

      // Local and league-pass listings say little to most readers, so only national ones count.
      const channel = broadcasts
        .filter((b) => b.market === 'national')
        .flatMap((b) => b.names)
        .find((name) => !PACKAGES.has(name));
      const note = event.season.type === 3 ? notes[0]?.headline?.replace(/ Presented by .*$/i, '') : undefined;
      const entities = league.homeFirst ? [home, away] : [away, home];
      const source = event.links[0]?.href;
      return {
        id: `espn-${event.id}`,
        category: 'sports' as const,
        subcategory: league.subcategory,
        title: entities.join(league.homeFirst ? ' v ' : ' at '),
        start_utc: new Date(event.date).toISOString(),
        time_precision: timeValid ? ('exact' as const) : ('tbd' as const),
        importance_base: league.importance({
          home,
          away,
          channel,
          note,
          seasonType: event.season.type,
          round: event.season.slug ?? '',
          ranked: competitors.filter((c) => (c.curatedRank?.current ?? 99) <= 25).length,
        }),
        entities,
        links: source?.startsWith('https://') ? { source } : {},
        source: 'espn',
        fetched_at: fetchedAt,
        meta: { ...(channel ? { channel } : {}), ...(note ? { note } : {}) },
      };
    });
  },
});

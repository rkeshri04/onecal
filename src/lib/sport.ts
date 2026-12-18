/** Which sport a league plays, so each one can have its own glyph. */
export type Sport = 'football' | 'soccer' | 'basketball' | 'baseball' | 'hockey' | 'cycling';

const LEAGUES: Record<Sport, string[]> = {
  football: ['NFL', 'College football'],
  soccer: [
    'Premier League', 'Champions League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1',
    'EFL Championship', 'Eredivisie', 'Primeira Liga',
  ],
  basketball: ['NBA', 'College basketball', "Women's basketball", 'NBA G League'],
  baseball: ['MLB'],
  hockey: ['NHL'],
  cycling: ['Cycling'],
};

const BY_LEAGUE = new Map(
  Object.entries(LEAGUES).flatMap(([sport, leagues]) => leagues.map((league) => [league, sport as Sport] as const)),
);

export const sportOf = (league: string): Sport | undefined => BY_LEAGUE.get(league);

/** A league standing for the whole group, or '' if it mixes sports. */
export function sharedLeague(leagues: string[]): string {
  const [first = ''] = leagues;
  return leagues.every((league) => sportOf(league) === sportOf(first)) ? first : '';
}

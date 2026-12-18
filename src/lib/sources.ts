/** How sources are named on the page and on the health page. */

/** By `event.source`, for "why is this here?". */
export const SOURCE_NAMES: Record<string, string> = {
  bea: 'Bureau of Economic Analysis',
  bls: 'Bureau of Labor Statistics',
  census: 'Census Bureau',
  espn: 'ESPN',
  fomc: 'Federal Reserve',
  jolpica: 'Jolpica F1',
  ll2: 'Launch Library 2',
  nasdaq: 'Nasdaq',
  wikipedia: 'Wikipedia',
};

/** By adapter id: what a reader is missing when that source fails. */
export const SOURCE_SUBJECTS: Record<string, string> = {
  bls: 'jobs and price report dates',
  bea: 'GDP report dates',
  census: 'Census report dates',
  fomc: 'Fed meeting dates',
  ll2: 'launch times',
  'espn-nfl': 'NFL games',
  'espn-ncaaf': 'college football games',
  'espn-nba': 'NBA games',
  'espn-mlb': 'MLB games',
  'espn-nhl': 'NHL games',
  'espn-epl': 'Premier League matches',
  'espn-ucl': 'Champions League matches',
  cycling: 'cycling stages',
  jolpica: 'F1 sessions',
  nasdaq: 'earnings dates',
};

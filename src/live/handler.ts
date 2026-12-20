/** `GET /api/live?league=NBA`: that league's running and finished games. Runs on the server only. */
import { LEAGUES, parseScores, scoreboardUrl, type League } from '../adapters/espn.ts';
import { HISTORY_MS } from '../lib/live.ts';
import { EASTERN } from '../lib/zoned.ts';
import type { LiveScore } from '../schema/event.ts';

const TTL_SECONDS = 15;
const TIMEOUT_MS = 8000;

export type GetText = (url: string) => Promise<string>;

const fetchText: GetText = async (url) => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // Cloudflare's cache, shared between isolates. Other runtimes ignore it.
    cf: { cacheTtl: TTL_SECONDS, cacheEverything: true },
  } as RequestInit);
  if (!response.ok) throw new Error(`${response.status} from ESPN`);
  return response.text();
};

const easternDate = new Intl.DateTimeFormat('en-CA', { timeZone: EASTERN });

const DAY_MS = 86_400_000;

/** The scoreboards of every US date the page can show finished or running games from. */
async function fetchScores(league: League, getText: GetText, now: number): Promise<LiveScore[]> {
  const dates = new Set<string>();
  for (let ms = now - HISTORY_MS; ms <= now; ms += DAY_MS) dates.add(easternDate.format(ms).replaceAll('-', ''));
  const lists = await Promise.all([...dates].map(async (d) => parseScores(league, await getText(scoreboardUrl(league, d)))));
  return lists.flat();
}

/** One upstream request per league however many readers ask at once. */
const recent = new Map<string, { at: number; scores: Promise<LiveScore[]> }>();

export async function liveResponse(url: URL, getText = fetchText, now = Date.now()): Promise<Response> {
  const league = LEAGUES.find((l) => l.subcategory === url.searchParams.get('league'));
  if (!league) return new Response('Unknown league', { status: 404 });

  let entry = recent.get(league.id);
  if (!entry || now - entry.at >= TTL_SECONDS * 1000) {
    entry = { at: now, scores: fetchScores(league, getText, now) };
    recent.set(league.id, entry);
  }
  try {
    return Response.json(await entry.scores, { headers: { 'cache-control': `public, max-age=${TTL_SECONDS}` } });
  } catch {
    recent.delete(league.id);
    return new Response('Scores are unavailable', { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}

import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { LiveScore, OneCalEvent } from '../schema/event.ts';
import { currentScores, leaguesToWatch, pastLeagues, type Seen } from '../lib/live.ts';

const POLL_MS = 30_000;

/**
 * Scores by event id. Results of older games are fetched once; polling happens only while
 * a game is unfinished and the page is visible.
 */
export function useLiveScores(events: OneCalEvent[] | null, now: number): ReadonlyMap<string, LiveScore> {
  const [seen, setSeen] = useState<ReadonlyMap<string, Seen>>(new Map());
  // The real clock: `?at=` can't change which games are being played.
  const leagues = events ? leaguesToWatch(events, seen, Date.now()).join('|') : '';
  const past = events ? pastLeagues(events, Date.now()).join('|') : '';

  const load = useCallback(async (league: string) => {
    const response = await fetch(`/api/live?league=${encodeURIComponent(league)}`);
    if (!response.ok) return;
    const scores = (await response.json()) as LiveScore[];
    const at = Date.now();
    setSeen((was) => new Map([...was, ...scores.map((score) => [score.id, { score, at }] as const)]));
  }, []);

  // Asked again when the events reload, which also retries a failed request.
  useEffect(() => {
    if (past) for (const league of past.split('|')) load(league).catch(() => {});
  }, [past, events]);

  useEffect(() => {
    if (!leagues) return;
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      // A failed request is retried at the next poll; meanwhile the score goes stale and is hidden.
      for (const league of leagues.split('|')) load(league).catch(() => {});
    };
    poll();
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [leagues]);

  return useMemo(() => currentScores(seen, Date.now()), [seen, now]);
}

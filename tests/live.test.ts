import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEAGUES, parseScores } from '../src/adapters/espn.ts';
import { currentScores, leaguesToWatch, pastLeagues, withScores, type Seen } from '../src/lib/live.ts';
import { rankDay } from '../src/lib/rank.ts';
import { buildTimeline } from '../src/lib/timeline.ts';
import { liveResponse } from '../src/live/handler.ts';
import type { LiveScore, OneCalEvent } from '../src/schema/event.ts';

const league = (name: string) => LEAGUES.find((l) => l.subcategory === name)!;
const game = (id: string, state: string, shortDetail: string, completed = state === 'post') => ({
  id,
  status: { type: { state, completed, shortDetail } },
  competitions: [{ competitors: [{ homeAway: 'home', score: '24' }, { homeAway: 'away', score: '17' }] }],
});
const board = (...events: unknown[]) => JSON.stringify({ events });

test('scores follow the title order and skip games not played', () => {
  const body = board(
    game('1', 'in', '4:12 - 3rd'),
    game('2', 'pre', '1:00 PM'),
    game('3', 'post', 'Postponed', false),
    game('4', 'post', 'FT'),
  );
  assert.deepEqual(parseScores(league('NFL'), body), [
    { id: 'espn-1', state: 'live', scores: ['17', '24'], status: '4:12 in the 3rd' },
    { id: 'espn-4', state: 'final', scores: ['17', '24'], status: 'Final' },
  ]);
  assert.deepEqual(parseScores(league('Premier League'), body)[0]!.scores, ['24', '17']);
});

test('football live scores include possession, down and distance, and red zone', () => {
  const nflGame = (id: string, state: string, shortDetail: string, situation: unknown) => ({
    id,
    status: { type: { state, completed: state === 'post', shortDetail } },
    competitions: [
      {
        competitors: [
          { id: '1', homeAway: 'away', score: '7', team: { id: '1', shortDisplayName: 'Falcons' } },
          { id: '28', homeAway: 'home', score: '3', team: { id: '28', shortDisplayName: 'Commanders' } },
        ],
        situation,
      },
    ],
  });
  const body = board(
    nflGame('1', 'in', '3:15 - 1st', {
      possession: '1',
      downDistanceText: '2nd & 6 at WSH 42',
      isRedZone: false,
    }),
    nflGame('2', 'in', '0:42 - 2nd', {
      possession: '28',
      shortDownDistanceText: '1st & Goal',
      possessionText: 'ATL 8',
      isRedZone: true,
    }),
    nflGame('3', 'in', 'Halftime', { possession: '1', downDistanceText: '1st & 10 at ATL 25' }),
    nflGame('4', 'post', 'Final', { possession: '1', downDistanceText: '1st & 10 at ATL 25' }),
    nflGame('5', 'in', '9:00 - 3rd', { possession: 99, isRedZone: 'nope' }),
  );
  const parsed = parseScores(league('NFL'), body);
  assert.equal(parsed[0]!.situation, 'Falcons, 2nd & 6 at WSH 42');
  assert.equal(parsed[1]!.situation, 'Commanders, 1st & Goal at ATL 8, red zone');
  assert.equal(parsed[2]!.situation, undefined);
  assert.equal(parsed[3]!.situation, undefined);
  assert.equal(parsed[4]!.situation, undefined);
  assert.equal(parseScores(league('NHL'), body)[0]!.situation, undefined);
});

test('baseball live scores include count, outs, and runners', () => {
  const mlbGame = (id: string, situation: unknown) => ({
    id,
    status: { type: { state: 'in', completed: false, shortDetail: 'Bot 4th' } },
    competitions: [
      {
        competitors: [{ homeAway: 'home', score: '2' }, { homeAway: 'away', score: '1' }],
        situation,
      },
    ],
  });
  const body = board(
    mlbGame('1', { balls: 2, strikes: 1, outs: 1, onFirst: true, onSecond: false, onThird: true }),
    mlbGame('2', { balls: 0, strikes: 2, outs: 2, onFirst: {}, onSecond: {}, onThird: {} }),
    mlbGame('3', { balls: 1, strikes: 0, outs: 0, onSecond: true }),
    mlbGame('4', { balls: 0, strikes: 0, outs: 3, onFirst: true }),
  );
  const parsed = parseScores(league('MLB'), body);
  assert.equal(parsed[0]!.situation, '2-1, 1 out, 1st & 3rd');
  assert.equal(parsed[1]!.situation, '0-2, 2 outs, bases loaded');
  assert.equal(parsed[2]!.situation, '1-0, 0 outs, on 2nd');
  assert.equal(parsed[3]!.situation, undefined);
});

test('the endpoint asks ESPN once within its cache time and rejects unknown leagues', async () => {
  const urls: string[] = [];
  const getText = async (url: string) => {
    urls.push(url);
    return board();
  };
  const url = new URL('http://x/api/live?league=NBA');
  const now = Date.parse('2026-12-20T07:00:00Z');
  assert.equal((await liveResponse(url, getText, now)).status, 200);
  await liveResponse(url, getText, now + 5000);
  assert.deepEqual(urls.map((u) => /dates=(\d+)/.exec(u)![1]).sort(), ['20261218', '20261219', '20261220']);
  assert.equal((await liveResponse(new URL('http://x/api/live?league=Nope'), getText, now)).status, 404);
});

test('a failed request is not cached', async () => {
  const url = new URL('http://x/api/live?league=NHL');
  const down = async () => Promise.reject(new Error('down'));
  assert.equal((await liveResponse(url, down, 0)).status, 502);
  assert.equal((await liveResponse(url, async () => board(), 1)).status, 200);
});

const now = Date.parse('2026-12-20T22:00:00Z');
const event = (id: string, hoursAgo: number, subcategory = 'NFL'): OneCalEvent => ({
  id,
  category: 'sports',
  subcategory,
  title: 'Bills at Chiefs',
  start_utc: new Date(now - hoursAgo * 3_600_000).toISOString(),
  time_precision: 'exact',
  importance_base: 60,
  entities: ['Bills', 'Chiefs'],
  links: {},
  source: 'espn',
  fetched_at: new Date(now).toISOString(),
  meta: {},
});
const score = (id: string, state: LiveScore['state']): LiveScore => ({ id, state, scores: ['3', '7'], status: '' });

test('only leagues with a started, unfinished game are watched', () => {
  const events = [event('a', 1), event('b', -1, 'NBA'), event('c', 9, 'MLB'), event('d', 2, 'NHL')];
  const seen = new Map<string, Seen>([['d', { score: score('d', 'final'), at: now }]]);
  assert.deepEqual(leaguesToWatch(events, seen, now), ['NFL']);
  // Older games are asked about once, final score or not.
  assert.deepEqual(pastLeagues([...events, event('e', 30, 'Premier League'), event('f', 60, 'NBA')], now), [
    'MLB',
    'Premier League',
  ]);
});

test('an unconfirmed running score is dropped, a final one is kept', () => {
  const seen = new Map<string, Seen>([
    ['a', { score: score('a', 'live'), at: now - 5 * 60_000 }],
    ['b', { score: score('b', 'final'), at: now - 5 * 60_000 }],
  ]);
  assert.deepEqual([...currentScores(seen, now).keys()], ['b']);
});

test('the score decides whether a game is over', () => {
  const ranked = rankDay([event('long', 4), event('quick', 1)], now);
  const scores = new Map([
    ['long', score('long', 'live')],
    ['quick', score('quick', 'final')],
  ]);
  const { earlier, upcoming } = buildTimeline(withScores(ranked, scores), now);
  assert.deepEqual(earlier.map((e) => e.id), ['quick']);
  assert.deepEqual(upcoming[0]!.entries.map((e) => e.id), ['long']);
});

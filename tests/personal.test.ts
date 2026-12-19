/** Ranking with preferences, time-zone bucketing and the notices. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain, freshnessNotice, likeName } from '../src/lib/copy.ts';
import { bucketByDay } from '../src/lib/data.ts';
import { adjustments, likeKey, NO_PREFS, parsePrefs, rate, teamKey, type Prefs } from '../src/lib/prefs.ts';
import { rankDay } from '../src/lib/rank.ts';
import { buildTimeline, toEntries } from '../src/lib/timeline.ts';
import type { OneCalEvent } from '../src/schema/event.ts';

process.env['TZ'] = 'America/New_York';

const game = (id: string, away: string, home: string, importance: number, start = '2027-01-10T18:00:00.000Z'): OneCalEvent => ({
  id,
  category: 'sports',
  subcategory: 'NBA',
  title: `${away} at ${home}`,
  start_utc: start,
  time_precision: 'exact',
  importance_base: importance,
  entities: [away, home],
  links: {},
  source: 'espn',
  fetched_at: start,
  meta: {},
});

const slate = [
  ...Array.from({ length: 20 }, (_, i) => game(`g${i}`, `A${i}`, `B${i}`, 56)),
  game('low', 'Jazz', 'Nets', 36),
];
const now = Date.parse('2027-01-10T08:00:00.000Z');
const prefs = (change: Partial<Prefs>): Prefs => ({ ...NO_PREFS, ...change });
const find = (p: Prefs, id = 'low') => rankDay(slate, now, p).find((r) => r.event.id === id)!;

test('a followed team is at least tier 2 and never clustered', () => {
  assert.equal(find(NO_PREFS).tier, 4);
  const follow = prefs({ follows: [teamKey(slate.at(-1)!, 'Jazz')] });
  assert.ok(find(follow).tier <= 2);
  assert.ok(toEntries(rankDay(slate, now, follow)).some((e) => e.kind === 'event' && e.id === 'low'));
  // Even when the league is disliked, and when several followed games exceed the quota.
  const many = prefs({ follows: slate.map((e) => teamKey(e, e.entities[0]!)), less: ['sports:NBA'] });
  assert.ok(rankDay(slate, now, many).every((r) => r.tier <= 2));
});

test('a muted category is gone from the ranking', () => {
  assert.equal(rankDay(slate, now, prefs({ muted: ['sports'] })).length, 0);
});

test('more and less move the weight, and replace each other', () => {
  const key = likeKey(slate[0]!);
  const liked = rate(NO_PREFS, key, 'more');
  assert.equal(find(liked).weight, 46);
  const disliked = rate(liked, key, 'less');
  assert.deepEqual(disliked.more, []);
  assert.equal(find(disliked).weight, 11);
  assert.deepEqual(rate(disliked, key, null).less, []);
  assert.deepEqual(rate(disliked, key, 'less').less, [key]);
  assert.equal(likeName(key), 'NBA games');
});

test('following a league boosts it without unfolding every game', () => {
  const league = prefs({ follows: ['league:NBA'] });
  assert.equal(find(league).weight, 48);
  assert.ok(toEntries(rankDay(slate, now, league)).length < slate.length);
});

test('why lists each part of the score', () => {
  const follow = prefs({ follows: [teamKey(slate.at(-1)!, 'Jazz')] });
  const { lines } = explain(find(follow), adjustments(find(follow).event, follow), now);
  assert.deepEqual(lines, [
    ['Importance from ESPN', '36'],
    ['You follow the Jazz', '+25'],
    ['Score', '61'],
  ]);
});

test('stored preferences survive bad input', () => {
  assert.deepEqual(parsePrefs('not json'), NO_PREFS);
  assert.deepEqual(parsePrefs('null'), NO_PREFS);
  assert.deepEqual(parsePrefs('{"follows":[1,"league:NFL"],"muted":"x","asked":true}'), {
    ...NO_PREFS,
    follows: ['league:NFL'],
    asked: true,
  });
});

test('the device time zone decides which day an event is on', () => {
  // 8:20 p.m. in New York, already tomorrow further east.
  const late = game('late', 'A', 'B', 60, '2027-01-11T01:20:00.000Z');
  const expected = {
    'America/New_York': '2027-01-10',
    'Europe/London': '2027-01-11',
    'Asia/Tokyo': '2027-01-11',
    'Asia/Kolkata': '2027-01-11',
  };
  for (const [zone, day] of Object.entries(expected)) {
    process.env['TZ'] = zone;
    assert.deepEqual([...bucketByDay([late]).keys()], [day], zone);
  }
  process.env['TZ'] = 'America/New_York';
});

test('an event with no time keeps its date and sits last in the day', () => {
  const untimed: OneCalEvent = { ...game('u', 'A', 'B', 60, '2027-01-10T00:00:00.000Z'), time_precision: 'day' };
  assert.deepEqual([...bucketByDay([untimed]).keys()], ['2027-01-10']);
  const evening = Date.parse('2027-01-11T01:00:00.000Z');
  const { earlier, upcoming } = buildTimeline(rankDay([untimed, slate[0]!], evening), evening);
  assert.equal(earlier.length, 1);
  assert.equal(upcoming.at(-1)!.part, 'anytime');
});

test('the freshness notice names what is stale', () => {
  const at = Date.parse('2027-01-10T12:00:00Z');
  const status = (id: string, stale: boolean) => ({ id, stale, count: 1, fetched_at: '2027-01-10T09:00:00Z' });
  assert.equal(freshnessNotice([status('ll2', false)], '2027-01-10T11:00:00Z', at), null);
  assert.equal(
    freshnessNotice([status('ll2', true)], '2027-01-10T11:00:00Z', at),
    "Launch times couldn't be refreshed. Showing what was there 3 hours ago.",
  );
  assert.equal(freshnessNotice([], '2027-01-08T12:00:00Z', at), 'Last updated 2 days ago.');
  // Offline, the age is always shown, however fresh the copy is.
  assert.equal(
    freshnessNotice([], new Date(at - 3 * 3_600_000).toISOString(), at, true),
    "You're offline. Updated 3 hours ago.",
  );
});

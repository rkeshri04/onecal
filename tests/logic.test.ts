import assert from 'node:assert/strict';
import { test } from 'node:test';
import insane from '../src/fixtures/insane.json' with { type: 'json' };
import normal from '../src/fixtures/normal.json' with { type: 'json' };
import quiet from '../src/fixtures/quiet.json' with { type: 'json' };
import { clusterTitle, daySentence, likeName, quietSentence, slateNote } from '../src/lib/copy.ts';
import { bucketByDay, shiftToToday } from '../src/lib/data.ts';
import { dayKey, formatDuration } from '../src/lib/dates.ts';
import { dayPath, isAppPath, parseDayPath } from '../src/lib/day-link.ts';
import { buildEventFile, type FixtureDay } from '../src/lib/fixtures.ts';
import { rankDay } from '../src/lib/rank.ts';
import { MARK_GAP, rulerMarks } from '../src/lib/ruler.ts';
import { skyColor, skyStops } from '../src/lib/sky.ts';
import { sunTimes } from '../src/lib/sun.ts';
import { buildTimeline, toEntries } from '../src/lib/timeline.ts';

process.env['TZ'] = 'America/New_York';
const file = buildEventFile('insane', { quiet, normal, insane } as Record<'quiet' | 'normal' | 'insane', FixtureDay>);
const today = new Date(2027, 2, 13);
const days = bucketByDay(shiftToToday(file.events, file.anchor, today));
const events = days.get(dayKey(today))!;
const at = (h: number) => new Date(2027, 2, 13, h).getTime();

test('fixtures: unique ids, UTC instants, about 250 events on the insane day', () => {
  assert.equal(new Set(file.events.map((e) => e.id)).size, file.events.length);
  assert.ok(file.events.every((e) => e.start_utc.endsWith('Z') && !Number.isNaN(Date.parse(e.start_utc))));
  assert.ok(events.length >= 230 && events.length <= 270, String(events.length));
});

test('shifting the anchor keeps wall-clock times across a DST change', () => {
  const jobs = days.get('2027-03-13')!.find((e) => e.title === 'Jobs report')!;
  assert.equal(new Date(jobs.start_utc).getHours(), 8);
  assert.ok(days.has('2027-03-14'));
});

test('at most 3 heroes, and they do not change with the clock', () => {
  const heroes = (now: number) => rankDay(events, now).filter((r) => r.tier === 1).map((r) => r.event.title);
  assert.deepEqual(heroes(at(0)), heroes(at(18)));
  assert.equal(heroes(at(0)).length, 3);
});

test('every event lands in exactly one row and the busy day stays short', () => {
  const entries = toEntries(rankDay(events, at(0)));
  const total = entries.reduce((n, e) => n + (e.kind === 'event' ? 1 : e.items.length), 0);
  assert.equal(total, events.length);
  assert.ok(entries.length <= 40, String(entries.length));
});

test('finished events fold into Earlier only for today', () => {
  const ranked = rankDay(events, at(15));
  assert.ok(buildTimeline(ranked, at(15)).earlier.length > 0);
  assert.equal(buildTimeline(ranked, null).earlier.length, 0);
});

test('the sentence joins the heroes as prose', () => {
  const heroes = rankDay(events, at(0)).filter((r) => r.tier === 1);
  const text = daySentence(heroes, at(0)).map((c) => c.text + c.tail).join('');
  assert.equal(text, 'The Abu Dhabi Grand Prix starts at 8:00, the jobs report lands at 8:30, and Chiefs and Bills kick off at 4:25.');
});

test('the quiet-day sentence keeps proper nouns capitalised', () => {
  const ranked = rankDay(events, at(0));
  const say = (title: string) => {
    const event = ranked.find((r) => r.event.title === title)!;
    return quietSentence('today', { label: 'Tomorrow', event });
  };
  assert.equal(say('Jobs report'), 'Nothing big today. Tomorrow has the jobs report at 8:30.');
  assert.equal(say('Abu Dhabi Grand Prix'), 'Nothing big today. Tomorrow has the Abu Dhabi Grand Prix at 8:00.');
});

test('running events stay out of Earlier', () => {
  const { earlier, upcoming } = buildTimeline(rankDay(events, at(14)), at(14));
  assert.equal(upcoming[0]!.part, 'live');
  const ids = earlier.flatMap((e) => (e.kind === 'event' ? [e.event] : e.items.map((r) => r.event)));
  assert.ok(ids.every((e) => e.title !== 'Jets at Dolphins'));
});

test('sky follows sunrise and sunset', () => {
  const winter = sunTimes(new Date(2026, 11, 20), 'America/New_York');
  assert.ok(winter.sunrise > 7 && winter.sunrise < 7.6, String(winter.sunrise));
  assert.ok(winter.sunset > 16.2 && winter.sunset < 16.8, String(winter.sunset));
  const stops = skyStops(winter);
  assert.equal(skyColor(stops, 0), '#2b2f5a');
  assert.equal(skyColor(stops, 12), '#8db8e0');
  assert.ok(stops.every(([h], i) => i === 0 || h >= stops[i - 1]![0]));
});

test('durations', () => {
  assert.equal(formatDuration(17_340_000), '4h 49m');
  assert.equal(formatDuration(65_000, true), '1m 5s');
});

test('events without two teams still read as sentences', () => {
  const stage = {
    id: 's', category: 'sports', subcategory: 'Cycling', title: 'Tour de France stage 3', start_utc: '2027-07-04T12:00:00.000Z',
    time_precision: 'day', importance_base: 72, entities: [], links: {}, source: 'wikipedia', fetched_at: '2027-07-04T00:00:00.000Z', meta: {},
  } as const;
  const report = {
    ...stage, id: 'e', category: 'earnings', subcategory: 'Earnings', title: 'Microsoft', entities: ['MSFT'], meta: { ticker: 'MSFT' },
  } as const;
  const ranked = rankDay([{ ...stage, entities: [] }, { ...report, entities: ['MSFT'] }], 0);
  assert.equal(daySentence(ranked, 0).map((c) => c.text + c.tail).join(''), 'The Tour de France stage 3 is today and Microsoft reports today.');
  assert.equal(clusterTitle({ kind: 'cluster', id: 'c', category: 'sports', subcategory: 'Cycling', start: 0, items: ranked.slice(0, 1), more: false }), 'Cycling, 1 stages');
  assert.equal(likeName('sports:Cycling'), 'Cycling stages');
});

test('ruler marks never overlap, and every timed row is on one', () => {
  const entries = buildTimeline(rankDay(events, at(0)), at(0)).upcoming.flatMap((s) => s.entries);
  const marks = rulerMarks(entries);
  for (const a of marks) {
    assert.ok(marks.every((b) => a === b || a.lane !== b.lane || Math.abs(a.at - b.at) >= MARK_GAP), a.id);
  }
  const timed = entries.filter((e) => (e.kind === 'event' ? e.event : e.items[0]!.event).time_precision === 'exact');
  const covered = new Set(marks.flatMap((m) => m.ids));
  assert.ok(timed.every((e) => covered.has(e.id)));
});

test('a day link round-trips and rejects dates that do not exist', () => {
  assert.equal(dayPath(new Date(2027, 2, 14)), '/2027-03-14');
  assert.equal(dayKey(parseDayPath('/2027-03-14')!), '2027-03-14');
  assert.equal(dayKey(parseDayPath('/2027-03-14/')!), '2027-03-14');
  for (const path of ['/', '/feeds', '/2027-02-30', '/2027-13-01', '/2027-03-14/x']) assert.equal(parseDayPath(path), null, path);
});

test('only today and real dates are app pages', () => {
  for (const path of ['/', '/index.html', '/2027-03-14']) assert.ok(isAppPath(path), path);
  for (const path of ['/random', '/20226-12-20', '/2027-02-30', '/2027-03-14/x']) assert.ok(!isAppPath(path), path);
});

test('a quieter day still gets a sentence, and the games it leaves out are counted', () => {
  const game = (id: number, importance_base: number) => ({
    ...events.find((e) => e.category === 'sports' && e.entities.length === 2)!,
    id: `g${id}`,
    subcategory: 'NFL',
    title: `A${id} at B${id}`,
    start_utc: new Date(at(13)).toISOString(),
    time_precision: 'exact' as const,
    importance_base,
  });
  const ranked = rankDay([76, 62, 62, 62, 62, 62, 62].map((n, i) => game(i, n)), at(0));
  // One ordinary league gets one place, not three near-identical clauses.
  assert.deepEqual(ranked.filter((r) => r.tier === 1).map((r) => r.event.id), ['g0']);
  assert.equal(slateNote(ranked)?.text, 'Plus 6 more NFL games from 1:00.');
  assert.equal(slateNote(ranked.slice(0, 4)), null);
});

/** The data layer, tested against trimmed copies of each source's real responses. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bea } from '../src/adapters/bea.ts';
import { bls } from '../src/adapters/bls.ts';
import { census } from '../src/adapters/census.ts';
import { cycling, parseStages } from '../src/adapters/cycling.ts';
import { espn, LEAGUES } from '../src/adapters/espn.ts';
import { fomc, parseMeetings } from '../src/adapters/fomc.ts';
import { adapters } from '../src/adapters/index.ts';
import { jolpica } from '../src/adapters/jolpica.ts';
import { ll2 } from '../src/adapters/ll2.ts';
import { nasdaq } from '../src/adapters/nasdaq.ts';
import type { Adapter, AdapterContext } from '../src/adapters/types.ts';
import { parseIcs, writeIcs } from '../src/lib/ics.ts';
import { zonedToUtc } from '../src/lib/zoned.ts';
import { buildFeed, FEEDS } from '../src/pipeline/feeds.ts';
import { assess } from '../src/pipeline/health.ts';
import { fetchWindow, runPipeline } from '../src/pipeline/run.ts';
import { SOURCE_NAMES, SOURCE_SUBJECTS } from '../src/lib/sources.ts';
import { eventSchema, type OneCalEvent } from '../src/schema/event.ts';

const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const now = new Date('2026-12-20T12:00:00Z');

/** A source is matched by part of its URL. The first match wins. */
const FILES: [part: string, file: string][] = [
  ['bls.gov', 'bls.ics'],
  ['bea.gov', 'bea.ics'],
  ['listview-2026', 'census-2026.html'],
  ['census.gov', 'census.html'],
  ['federalreserve.gov', 'fomc.html'],
  ['thespacedevs.com', 'll2.json'],
  ['football/nfl', 'espn-nfl.json'],
  ['football/college-football', 'espn-ncaaf.json'],
  ['basketball/nba', 'espn-nba.json'],
  ['baseball/mlb', 'espn-mlb.json'],
  ['hockey/nhl', 'espn-nhl.json'],
  ['soccer/eng.1', 'espn-epl.json'],
  ['soccer/uefa.champions', 'espn-ucl.json'],
  ['page=2027+Tour+de+France', 'cycling.json'],
  ['jolpi.ca', 'jolpica.json'],
  ['date=2026-12-22', 'nasdaq.json'],
];
/** What sources that are asked piece by piece say when they have nothing. */
const EMPTY: [part: string, body: string][] = [
  ['wikipedia.org', '{"error":{"code":"missingtitle"}}'],
  ['nasdaq.com', '{"data":{"rows":null}}'],
];
const getText: AdapterContext['getText'] = async (url) => {
  // Scoreboards are asked one date at a time; only one date has games.
  const date = /dates=(\d+)/.exec(url)?.[1];
  if (date && date !== (url.includes('eng.1') ? '20261226' : '20261220')) return '{"events":[]}';
  const file = FILES.find(([part]) => url.includes(part))?.[1];
  return file ? fixture(file) : EMPTY.find(([part]) => url.includes(part))![1];
};

const context: AdapterContext = { ...fetchWindow(now), fetchedAt: now.toISOString(), getText };
const run = async (adapter: Adapter): Promise<OneCalEvent[]> => {
  const events = await adapter.run(context);
  assert.ok(events.length > 0, `${adapter.id} produced nothing`);
  for (const event of events) eventSchema.parse(event);
  assert.equal(new Set(events.map((e) => e.id)).size, events.length, `${adapter.id} repeats an id`);
  return events;
};
const find = (events: OneCalEvent[], title: string) => events.find((e) => e.title === title)!;
const league = (id: string) => espn(LEAGUES.find((l) => l.id === id)!);

test('every adapter has a fixture and returns schema-valid events', async () => {
  for (const adapter of adapters({})) {
    const events = await run(adapter);
    assert.ok(SOURCE_SUBJECTS[adapter.id], `${adapter.id} has no subject in sources.ts`);
    for (const { source } of events) assert.ok(SOURCE_NAMES[source], `${source} has no name in sources.ts`);
  }
});

test('Eastern wall time converts on both sides of DST', () => {
  assert.equal(zonedToUtc(2027, 3, 13, 8, 30).toISOString(), '2027-03-13T13:30:00.000Z');
  assert.equal(zonedToUtc(2027, 3, 14, 8, 30).toISOString(), '2027-03-14T12:30:00.000Z');
  assert.equal(zonedToUtc(2027, 11, 6, 14, 0).toISOString(), '2027-11-06T18:00:00.000Z');
  assert.equal(zonedToUtc(2027, 11, 7, 14, 0).toISOString(), '2027-11-07T19:00:00.000Z');
});

test('BLS releases keep their Eastern time in winter and summer', async () => {
  const events = await run(bls(undefined));
  assert.equal(find(events, 'Jobs report').start_utc, '2025-01-10T13:30:00.000Z');
  assert.equal(find(events, 'CPI report').start_utc, '2025-07-15T12:30:00.000Z');
  assert.ok(find(events, 'State Job Openings and Labor Turnover').importance_base < 50);
});

test('BEA names the headline releases', async () => {
  const events = await run(bea);
  assert.equal(find(events, 'GDP report').start_utc, '2026-02-20T13:30:00.000Z');
  assert.equal(find(events, 'PCE inflation report').importance_base, 80);
  assert.equal(find(events, 'Trade report').start_utc, '2025-01-07T13:30:00.000Z');
  assert.ok(find(events, 'GDP by County and Personal Income by County').importance_base < 50);
});

test('FOMC decisions fall on the last day of the meeting, at 2 p.m. Eastern', async () => {
  const meetings = parseMeetings(fixture('fomc.html'));
  assert.deepEqual(
    meetings.filter((m) => m.year === 2027).map((m) => `${m.month}/${m.day}`),
    ['1/27', '3/17', '4/28', '6/9', '7/28', '9/15', '10/27', '11/17'],
  );
  // "Oct/Nov 31-1" lands in November, and the 2025 notation vote is not a meeting.
  assert.ok(meetings.some((m) => m.year === 2023 && m.month === 11 && m.day === 1));
  assert.ok(!meetings.some((m) => m.year === 2025 && m.day === 22));
  const events = await run(fomc);
  assert.ok(events.some((e) => e.start_utc === '2027-06-09T18:00:00.000Z'));
});

test('launches get short titles, ranks and a webcast link', async () => {
  const events = await run(ll2);
  const starship = find(events, 'Starship flight 16');
  assert.equal(starship.start_utc, '2026-12-20T21:00:00.000Z');
  assert.equal(starship.importance_base, 85);
  assert.match(starship.links.watch!, /^https:/);
  assert.ok(find(events, 'Starlink batch'));
});

test('ESPN orders teams by sport', async () => {
  const [nfl, epl] = await Promise.all(['espn-nfl', 'espn-epl'].map((id) => run(league(id))));
  assert.match(nfl![0]!.title, /^Cowboys at Rams$/);
  assert.match(epl![0]!.title, / v /);
  assert.equal(epl![0]!.entities[0], 'Aston Villa');
});

test('postseason games carry their title and rank; subscriptions are not channels', async () => {
  const bowls = await run(league('espn-ncaaf'));
  const quarterfinal = bowls[0]!;
  assert.equal(quarterfinal.category === 'sports' && quarterfinal.meta.note, 'College Football Playoff Quarterfinal at the Goodyear Cotton Bowl Classic');
  assert.equal(quarterfinal.importance_base, 82);
  const [series] = await run(league('espn-mlb'));
  assert.equal(series!.importance_base, 78);
  const [match] = await run(league('espn-ucl'));
  assert.match(match!.title, / v /);
  const hockey = await run(league('espn-nhl'));
  assert.ok(!hockey.some((e) => e.category === 'sports' && e.meta.channel === 'ESPN+'));
});

test('Census reads both years near New Year, at Eastern time, without BEA duplicates', async () => {
  const events = await run(census);
  assert.equal(find(events, 'Retail sales report').start_utc, '2027-01-15T13:30:00.000Z');
  assert.equal(find(events, 'Durable goods orders').start_utc, '2026-12-23T13:30:00.000Z');
  assert.ok(!events.some((e) => e.title.startsWith('U.S. International Trade')));
});

test('earnings keep prominent companies, and only claim a time when there is one', async () => {
  const events = await run(nasdaq);
  assert.ok(!events.some((e) => e.entities[0] === 'TINY'));
  const att = find(events, 'AT&T');
  assert.equal(att.start_utc, '2026-12-22T13:00:00.000Z');
  assert.equal(att.category === 'earnings' && att.meta.when, 'bmo');
  assert.equal(find(events, 'Microsoft').time_precision, 'day');
  assert.ok(find(events, 'Progressive'));
});

test('grand tour stages skip rest days and state only a date', async () => {
  const stages = parseStages(JSON.parse(fixture('cycling.json')).parse.wikitext);
  assert.deepEqual(stages.map((s) => `${s.number}:${s.day}/${s.month}`), ['1:2/7', '2:3/7', '3:4/7', '4:6/7', '21:25/7']);
  assert.equal(stages[1]!.route, 'Keswick (England) to Liverpool (England)');
  const events = await run(cycling);
  assert.equal(events[0]!.title, 'Tour de France stage 1');
  assert.equal(events[0]!.time_precision, 'day');
  assert.ok(events[0]!.importance_base > events[1]!.importance_base);
});

test('F1 sessions are separate events', async () => {
  const events = await run(jolpica);
  assert.equal(find(events, 'Australian Grand Prix').start_utc, '2026-03-08T04:00:00.000Z');
  assert.ok(find(events, 'Australian Grand Prix qualifying'));
});

const quiet = () => {};
const failing = (id: string): Adapter => ({ id, run: () => Promise.reject(new Error('down')) });

test('a failed source keeps its last good data, marked stale', async () => {
  const sources = adapters({});
  const first = await runPipeline(sources, {}, now, getText, quiet);
  assert.ok(first.data.sources.every((s) => !s.stale));

  const later = new Date(now.getTime() + 3 * 3_600_000);
  const broken = sources.map((a) => (a.id === 'll2' ? failing('ll2') : a));
  const second = await runPipeline(broken, first.store, later, getText, quiet);
  assert.deepEqual(second.data.sources.find((s) => s.id === 'll2'), {
    id: 'll2',
    stale: true,
    fetched_at: now.toISOString(),
    count: first.data.sources.find((s) => s.id === 'll2')!.count,
  });
  assert.equal(second.data.events.length, first.data.events.length);
});

test('a source that has never worked is stale and empty, and changed markup counts as failure', async () => {
  const { data, store } = await runPipeline([failing('x'), fomc], {}, now, async () => '<html></html>', quiet);
  assert.deepEqual(data.sources.map((s) => [s.stale, s.fetched_at, s.count]), [[true, null, 0], [true, null, 0]]);
  assert.deepEqual(store, {});
});

test('events.json holds the coming days; the store keeps full schedules', async () => {
  const { data, store } = await runPipeline(adapters({}), {}, now, getText, quiet);
  const { from, to } = fetchWindow(now);
  assert.ok(data.events.every((e) => Date.parse(e.start_utc) >= from.getTime() && Date.parse(e.start_utc) < to.getTime()));
  assert.ok(store['fomc']!.events.length >= 8);
  assert.ok(!data.events.some((e) => e.source === 'fomc'));
});

test('feeds are valid ICS: CRLF, folded lines, escaped text', async () => {
  const ics = writeIcs('Test', [
    { uid: 'a', stamp: now.toISOString(), start: now.toISOString(), end: null, summary: `Sales, GDP; ${'é'.repeat(80)}` },
  ]);
  assert.ok(ics.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(!/(?<!\r)\n/.test(ics));
  const [event] = parseIcs(ics);
  assert.equal(event!['SUMMARY']!.value, `Sales, GDP; ${'é'.repeat(80)}`);
  assert.equal(event!['DTSTART']!.value, '20261220');

  const { store } = await runPipeline(adapters({}), {}, now, getText, quiet);
  for (const id of Object.keys(FEEDS)) assert.match(buildFeed(id, store), /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
  assert.equal(parseIcs(buildFeed('fomc', store)).length, store['fomc']!.events.length);
});

/** A source that delivers `count` launches, or fails when `count` is null. */
const source = (count: number | null): Adapter => ({
  id: 'x',
  run: async () => {
    if (count === null) throw new Error('down');
    const [launch] = await run(ll2);
    return Array.from({ length: count }, (_, i) => ({ ...launch!, id: `x-${i}`, start_utc: now.toISOString() }));
  },
});

test('alerts fire on the first run that fails, empties or swings, and not again', async () => {
  let store: Parameters<typeof assess>[1] = {};
  let health: Parameters<typeof assess>[0] = null;
  const step = async (count: number | null) => {
    const result = await runPipeline([source(count)], store, now, getText, quiet);
    health = assess(health, store, result.store, result.data, result.errors);
    store = result.store;
    return { ...health.sources[0]!, alert: health.alerts[0]?.message };
  };

  assert.equal((await step(10)).alert, undefined);
  assert.equal((await step(15)).alert, undefined);
  assert.deepEqual(await step(4).then((s) => [s.alert, s.removed, s.previous]), ['Went from 15 to 4 events.', 11, 15]);
  assert.equal((await step(null)).alert, 'Fetch failed: down');
  assert.deepEqual(await step(null).then((s) => [s.alert, s.count, s.ok]), [undefined, 4, false]);
  assert.equal((await step(0)).alert, 'Returned no events.');
  assert.equal((await step(0)).alert, undefined);
});

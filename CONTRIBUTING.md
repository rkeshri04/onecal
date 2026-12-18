# Adding a source to OneCal

A source is one adapter: a small module that fetches a schedule and returns events in OneCal's shape. This guide is everything you need to add one. Expect it to take under two hours.

## Before you start

You need Node 22.18 or newer and pnpm.

```sh
pnpm install
pnpm test
```

Pick a source that:

- publishes **schedules** (what happens and when), not live scores;
- can be read without a login or a paid key;
- you are allowed to read automatically. Check its terms and rate limits.

Prefer, in this order: an ICS or JSON feed from whoever runs the event, a documented API, a stable HTML table, an undocumented API.

## The event shape

`src/schema/event.ts` is the contract. Every event is validated against it, and invalid ones are dropped.

| Field | What to put in it |
|---|---|
| `id` | Unique and the same on every run, e.g. `mysource-<their id>`. Don't use array positions. |
| `category` | `sports`, `econ`, `launch`, `motorsport` or `earnings` |
| `subcategory` | The league or agency, as readers know it: `NBA`, `Census`. Rows are grouped by it. |
| `title` | Short and plain: `Retail sales report`, not the source's full release name. |
| `start_utc` | An ISO instant ending in `Z`. |
| `time_precision` | `exact`, `hour`, `day` or `tbd`. See below. |
| `importance_base` | 0–100. See below. |
| `entities` | Team names or tickers, so readers can follow them. Otherwise `[]`. |
| `links` | `source` and, for webcasts, `watch`. Only `http(s)` URLs, or leave them out. |
| `source` | Who the data comes from, e.g. `census`. |
| `fetched_at` | `context.fetchedAt`. |
| `meta` | Depends on the category; the schema lists the fields. |

If you need a field that isn't there, add it to the schema first.

**Times.** Always UTC. If the source gives a wall-clock time, convert it with `zonedToUtc` from `src/lib/zoned.ts`, which handles daylight saving. Never convert to anyone's local time. If only the date is known, use `time_precision: 'day'` and noon UTC on that date (`2027-03-14T12:00:00.000Z`). Never invent a time.

**Importance.** This decides how big the row is.

| Score | Meaning | Examples |
|---|---|---|
| 85–100 | Most people would want to know | Fed decision, jobs report |
| 70–84 | Can be one of the day's three headlines | Playoff game, retail sales |
| 50–69 | Gets a full row | Nationally televised game |
| 35–49 | Gets a short row | Ordinary league match |
| under 35 | Grouped with others | Minor releases |

Be conservative. A source that scores everything high pushes everything else down.

## Write the adapter

Create `src/adapters/example.ts`:

```ts
import { z } from 'zod';
import type { Adapter } from './types.ts';

const API = 'https://api.example.org/schedule';

/** Describe only the fields you read. A changed shape then fails loudly. */
const response = z.object({
  matches: z.array(z.object({ id: z.string(), home: z.string(), away: z.string(), kickoff: z.string() })),
});

export const example: Adapter = {
  id: 'example',
  async run({ from, to, getText, fetchedAt }) {
    const url = `${API}?from=${from.toISOString()}&to=${to.toISOString()}`;
    const { matches } = response.parse(JSON.parse(await getText(url, { ttlMinutes: 360 })));

    return matches.map((match) => ({
      id: `example-${match.id}`,
      category: 'sports' as const,
      subcategory: 'Example League',
      title: `${match.home} v ${match.away}`,
      start_utc: new Date(match.kickoff).toISOString(),
      time_precision: 'exact' as const,
      importance_base: 40,
      entities: [match.home, match.away],
      links: {},
      source: 'example',
      fetched_at: fetchedAt,
      meta: {},
    }));
  },
};
```

Rules:

- **Fetch only through `getText`.** It caches for `ttlMinutes`, times out and throws on errors. Set the TTL so reruns stay well inside the rate limit.
- **Throw when something is wrong.** The pipeline keeps your last good data and marks it stale. Don't catch errors and return `[]`: that erases good data.
- **An empty page is not the same as a broken one.** An off-season league may return nothing. A page where your parser finds nothing at all should throw.
- **Return the full schedule if the source gives it.** The pipeline trims `events.json` to the coming days, and calendar feeds use the rest.
- Request many dates one at a time, not in parallel.
- No new dependencies for parsing. See `census.ts` (HTML) and `bls.ts` (ICS).

Another ESPN league needs no new adapter: add an entry to `LEAGUES` in `src/adapters/espn.ts`, then follow the steps below.

## Register it

1. **`src/adapters/index.ts`:** add it to the list.
2. **`src/lib/sources.ts`:** add `SOURCE_NAMES[<event source>]` and `SOURCE_SUBJECTS[<adapter id>]`. The subject completes the sentence "… couldn't be refreshed".
3. **`src/lib/feed-list.ts`:** add a calendar feed for a new league or agency. Feed URLs are permanent, so choose the slug carefully.
4. **`src/lib/prefs.ts`** (optional): add the league to `MORE_INTERESTS` so readers can follow it.

For sports, add the league to `src/lib/sport.ts` so it gets its sport's glyph, and check `src/lib/copy.ts`: `GAME_VERBS` words the headline ("tip off", "face off"), and `LEAGUE_NOUNS` covers leagues whose events aren't games.

## Test it

1. Save a small piece of a **real** response as `tests/fixtures/example.json`. A few events are enough. Remove anything personal or secret.
2. In `tests/data.test.ts`, add `['api.example.org', 'example.json']` to `FILES`.
3. Add a test for whatever could go wrong: a time-zone conversion, a cancelled event, a title you shorten.

```ts
test('example matches are in UTC', async () => {
  const events = await run(example);
  assert.equal(find(events, 'Ajax v PSV').start_utc, '2027-03-14T13:30:00.000Z');
});
```

The test `every adapter has a fixture and returns schema-valid events` covers the schema, unique ids and the names from step 2.

## Run it for real

```sh
pnpm fetch-events   # your source should say "ok" with a sensible count
pnpm check-health   # explains anything that looks wrong
pnpm check
pnpm test
pnpm build && pnpm preview
```

Then open the page and check a few events against the source's own website, including their times. `/health` shows each source's last success, event count and changes since the previous run.

## Pull request

Say which source you added, link its terms or docs, and state its rate limit and how often your TTL lets the adapter call it.

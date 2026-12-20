/**
 * The normalized event every data source produces. All instants are UTC ISO strings.
 * The client imports only the types from here, so zod stays out of the page bundle.
 */
import { z } from 'zod';

const utc = z.iso.datetime();
const link = z.url({ protocol: /^https?$/ });
const timePrecision = z.enum(['exact', 'hour', 'day', 'tbd']);

const base = {
  id: z.string().min(1),
  /** League or agency, e.g. "NBA" or "BLS". Clusters group on it. */
  subcategory: z.string().min(1),
  title: z.string().min(1),
  start_utc: utc,
  end_utc: utc.optional(),
  time_precision: timePrecision,
  /** 0–100, set by the source adapter. */
  importance_base: z.number().min(0).max(100),
  /** Teams or tickers. */
  entities: z.array(z.string().min(1)),
  links: z.object({ watch: link.optional(), source: link.optional() }),
  source: z.string().min(1),
  fetched_at: utc,
};

const variant = <C extends string, M extends z.ZodRawShape>(category: C, meta: M) =>
  z.object({ ...base, category: z.literal(category), meta: z.object(meta) });

export const eventSchema = z.discriminatedUnion('category', [
  /** `note` is a line about the fixture itself: a bowl name, a series game, a stage route. */
  variant('sports', { channel: z.string().optional(), note: z.string().optional() }),
  variant('econ', { impact: z.enum(['high', 'medium', 'low']), previous: z.string().optional() }),
  variant('launch', { vehicle: z.string(), pad: z.string().optional() }),
  variant('motorsport', { session: z.string() }),
  /** `when` is absent until the company says whether it reports before or after trading. */
  variant('earnings', { ticker: z.string(), when: z.enum(['bmo', 'amc']).optional() }),
]);

export type OneCalEvent = z.infer<typeof eventSchema>;
export type Category = OneCalEvent['category'];
export type TimePrecision = z.infer<typeof timePrecision>;

/** A game in progress or just finished, served by `/api/live`. It is never stored with the events. */
export interface LiveScore {
  /** The event's `id`. */
  id: string;
  state: 'live' | 'final';
  /** In the order of the event's `entities`. */
  scores: [string, string];
  /** The clock or period, e.g. "4:12 in the 3rd", or "Final". */
  status: string;
  /** In-game context when the scoreboard provides it, e.g. possession and down/distance. */
  situation?: string;
}

export interface EventFile {
  /** Local calendar date that the fixtures treat as "today", YYYY-MM-DD. */
  anchor: string;
  events: OneCalEvent[];
}

export interface SourceStatus {
  id: string;
  /** True when the last run failed and the events are from an earlier one. */
  stale: boolean;
  /** Last successful fetch, or null if there has never been one. */
  fetched_at: string | null;
  count: number;
}

/** `data/events.json`, written by the scheduled fetch. */
export interface DataFile {
  generated_at: string;
  sources: SourceStatus[];
  events: OneCalEvent[];
}

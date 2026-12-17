/** The normalized event every data source produces. All instants are UTC ISO strings. */
export type Category = 'sports' | 'econ' | 'launch' | 'motorsport' | 'earnings';

export type TimePrecision = 'exact' | 'hour' | 'day' | 'tbd';

interface Meta {
  sports: { channel?: string };
  econ: { impact: 'high' | 'medium' | 'low'; previous?: string };
  launch: { vehicle: string; pad?: string };
  motorsport: { session: string };
  earnings: { ticker: string; when: 'bmo' | 'amc' };
}

interface BaseEvent {
  id: string;
  /** League or agency, e.g. "NBA" or "BLS". Clusters group on it. */
  subcategory: string;
  title: string;
  start_utc: string;
  end_utc?: string;
  time_precision: TimePrecision;
  /** 0–100, set by the source adapter. */
  importance_base: number;
  /** Teams or tickers. */
  entities: string[];
  links: { watch?: string; source?: string };
  source: string;
  fetched_at: string;
}

export type OneCalEvent = {
  [C in Category]: BaseEvent & { category: C; meta: Meta[C] };
}[Category];

export interface EventFile {
  /** Local calendar date that the fixtures treat as "today", YYYY-MM-DD. */
  anchor: string;
  events: OneCalEvent[];
}

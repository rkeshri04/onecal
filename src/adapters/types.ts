import type { OneCalEvent } from '../schema/event.ts';

export interface FetchOptions {
  /** How long a cached response may be reused. */
  ttlMinutes: number;
  userAgent?: string;
}

export interface AdapterContext {
  /** Sources that are asked by date fetch this range; full schedules may return more. */
  from: Date;
  to: Date;
  /** Stamped on every event. */
  fetchedAt: string;
  /** Cached GET that throws on anything but a 2xx. */
  getText: (url: string, options: FetchOptions) => Promise<string>;
}

export interface Adapter {
  /** Names the source in the store, so its last good data survives a failed run. */
  id: string;
  /** Throws if the source can't be read or no longer looks as expected. */
  run: (context: AdapterContext) => Promise<OneCalEvent[]>;
}

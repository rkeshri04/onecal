/** The small part of RFC 5545 that OneCal reads and writes. */
import { EASTERN, zonedToUtc } from './zoned.ts';

export interface IcsProperty {
  value: string;
  params: Record<string, string>;
}

export type IcsEvent = Partial<Record<string, IcsProperty>>;

const unescape = (text: string): string => text.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));

export function parseIcs(text: string): IcsEvent[] {
  const events: IcsEvent[] = [];
  let current: IcsEvent | null = null;
  for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (line === 'BEGIN:VEVENT') current = {};
    else if (line === 'END:VEVENT') {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const [name, ...params] = line.slice(0, colon).split(';');
      current[name!] = {
        value: unescape(line.slice(colon + 1)),
        params: Object.fromEntries(params.map((p) => p.split('=') as [string, string])),
      };
    }
  }
  return events;
}

/**
 * The instant of a DTSTART. Values without a "Z" are US Eastern, which is what the
 * agency feeds use (some under legacy names such as "US-Eastern"). Null for date-only values.
 */
export function icsInstant({ value }: IcsProperty): Date | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})\d{2}(Z?)$/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1, 6).map(Number) as [number, number, number, number, number];
  return m[6] ? new Date(Date.UTC(y, mo - 1, d, h, mi)) : zonedToUtc(y, mo, d, h, mi, EASTERN);
}

export interface IcsEntry {
  uid: string;
  stamp: string;
  start: string;
  /** Null for an all-day entry. */
  end: string | null;
  summary: string;
  url?: string | undefined;
}

const escape = (text: string): string => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

const basic = (iso: string): string => iso.replace(/[-:]|\.\d{3}/g, '');

/** Lines are limited to 75 bytes, and a multi-byte character must not be split. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

export function writeIcs(name: string, entries: IcsEntry[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OneCal//Feeds//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(name)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT3H',
    'X-PUBLISHED-TTL:PT3H',
    ...entries.flatMap((e) => [
      'BEGIN:VEVENT',
      `UID:${escape(e.uid)}`,
      `DTSTAMP:${basic(e.stamp)}`,
      ...(e.end === null
        ? [`DTSTART;VALUE=DATE:${basic(e.start).slice(0, 8)}`]
        : [`DTSTART:${basic(e.start)}`, `DTEND:${basic(e.end)}`]),
      `SUMMARY:${escape(e.summary)}`,
      // A URI is not escaped like text, so it must not be able to start a new line.
      ...(e.url ? [`URL:${e.url.replace(/[\r\n]/g, '')}`] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

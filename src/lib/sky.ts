import type { SunTimes } from './sun.ts';

type Stop = [hour: number, hex: string];

/** The sky over one day, with its turning points moved to the real sunrise and sunset. */
export function skyStops({ sunrise, sunset }: SunTimes): Stop[] {
  const rise = Math.min(10, Math.max(3, sunrise));
  const set = Math.min(21, Math.max(14, sunset));
  const dayStart = Math.min(rise + 3, (rise + set) / 2);
  const dayEnd = Math.max(set - 2.5, dayStart);
  return [
    [0, '#2B2F5A'],
    [rise, '#E9A6A0'],
    [dayStart, '#8DB8E0'],
    [dayEnd, '#8DB8E0'],
    [set, '#E8A14A'],
    [Math.min(23.5, set + 2.5), '#3C3A6E'],
    [24, '#2B2F5A'],
  ];
}

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function skyColor(stops: Stop[], hour: number): string {
  const next = Math.max(1, stops.findIndex(([h]) => h >= hour));
  const [h0, c0] = stops[next - 1]!;
  const [h1, c1] = stops[next]!;
  const t = h1 === h0 ? 1 : (hour - h0) / (h1 - h0);
  const to = channels(c1);
  const mixed = channels(c0).map((v, i) => Math.round(v + (to[i]! - v) * t));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export const skyGradient = (stops: Stop[]): string =>
  `linear-gradient(to bottom, ${stops.map(([h, c]) => `${c} ${((h / 24) * 100).toFixed(2)}%`).join(', ')})`;

import { useEffect } from 'preact/hooks';
import { skyColor, skyGradient, skyStops } from '../lib/sky.ts';
import { sunTimes } from '../lib/sun.ts';

/** Paints the spine and now line for the time of day. */
export function useSky(now: number): void {
  useEffect(() => {
    const date = new Date(now);
    const stops = skyStops(sunTimes(date));
    const { style } = document.documentElement;
    style.setProperty('--sky', skyColor(stops, date.getHours() + date.getMinutes() / 60));
    style.setProperty('--sky-gradient', skyGradient(stops));
  }, [now]);
}

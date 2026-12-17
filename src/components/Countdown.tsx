import { useEffect, useState } from 'preact/hooks';
import type { OneCalEvent } from '../schema/event.ts';
import { countdownVerb } from '../lib/copy.ts';
import { formatDuration } from '../lib/dates.ts';

interface Props {
  event: OneCalEvent;
  clockOffset: number;
}

/** Launches tick by the second; everything else by the minute. */
export function Countdown({ event, clockOffset }: Props) {
  const seconds = event.category === 'launch';
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), seconds ? 1000 : 15_000);
    return () => clearInterval(id);
  }, [seconds]);

  const left = Date.parse(event.start_utc) - (Date.now() + clockOffset);
  if (left <= 0) return null;
  return (
    <span class="countdown">
      {countdownVerb(event)} {formatDuration(left, seconds)}
    </span>
  );
}

export const WatchLink = ({ event }: { event: OneCalEvent }) =>
  event.links.watch ? (
    <a class="watch" href={event.links.watch} target="_blank" rel="noopener noreferrer">
      Watch webcast
    </a>
  ) : null;

import { dayFraction } from '../lib/dates.ts';
import { useClock } from '../hooks/useClock.ts';
import { useSky } from '../hooks/useSky.ts';
import { Ruler } from './Ruler.tsx';

/** An address that is neither today nor a day. It keeps the sky, so it still feels like OneCal. */
export function NotFound() {
  const now = useClock(0);
  useSky(now);

  return (
    <>
      <Ruler marks={[]} now={dayFraction(now)} active={null} onPick={() => {}} />
      <main class="lost">
        <h1>Nothing to show here!</h1>
        <p>The link might have a typo. Here's what's actually on.</p>
        <a href="/">See what's on today</a>
      </main>
    </>
  );
}

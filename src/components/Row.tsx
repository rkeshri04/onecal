import type { Category, OneCalEvent } from '../schema/event.ts';
import { eventDetail } from '../lib/copy.ts';
import { formatFullTime, formatTime } from '../lib/dates.ts';
import type { Ranked } from '../lib/rank.ts';
import { Countdown, WatchLink } from './Countdown.tsx';
import { Glyph } from './Glyph.tsx';

export interface RowContext {
  clockOffset: number;
  /** The next hero still to start, which gets the surface. */
  nextId: string | null;
  flash: Category | null;
}

function Tag({ event: e }: { event: OneCalEvent }) {
  if (e.category === 'sports') return e.meta.channel ? <span class="tag">{e.meta.channel}</span> : null;
  if (e.category === 'motorsport') return <span class="tag">{e.meta.session}</span>;
  if (e.category === 'earnings') {
    const label = e.meta.when === 'bmo' ? 'Before market open' : 'After market close';
    return (
      <abbr class="tag" title={label} aria-label={label}>
        {e.meta.when.toUpperCase()}
      </abbr>
    );
  }
  return null;
}

interface Props extends RowContext {
  item: Ranked;
  state?: 'past' | 'preview';
}

export function Row({ item, state, clockOffset, nextId, flash }: Props) {
  const { event, start, tier } = item;
  const next = !state && event.id === nextId;
  const compact = !next && (tier > 2 || state === 'preview');
  const detail = compact ? undefined : eventDetail(event);
  const launch = event.category === 'launch' && !compact && !state;
  const tbd = event.time_precision === 'tbd';

  const classes = ['row', `tier-${tier}`, compact && 'compact', next && 'next', state, flash === event.category && 'flash'];

  return (
    <li class={classes.filter(Boolean).join(' ')} data-row data-id={event.id} tabIndex={-1}>
      <time dateTime={event.start_utc} aria-label={tbd ? 'Time to be decided' : formatFullTime(start)}>
        {tbd ? 'TBD' : formatTime(start)}
      </time>
      <Glyph category={event.category} />
      <div class="body">
        <span class="title">
          {event.title}
          {event.category === 'earnings' && <span class="ticker"> {event.meta.ticker}</span>}
        </span>
        {detail && <span class="detail">{detail}</span>}
        {(next || launch) && (
          <span class="live">
            <Countdown event={event} clockOffset={clockOffset} />
            <WatchLink event={event} />
          </span>
        )}
      </div>
      <Tag event={event} />
    </li>
  );
}

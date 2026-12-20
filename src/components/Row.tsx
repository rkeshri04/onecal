import type { Category, LiveScore, OneCalEvent } from '../schema/event.ts';
import { longPress } from '../hooks/longPress.ts';
import { eventDetail } from '../lib/copy.ts';
import { formatFullTime, formatTime } from '../lib/dates.ts';
import type { Ranked } from '../lib/rank.ts';
import { isUntimed } from '../lib/timing.ts';
import { Countdown, WatchLink } from './Countdown.tsx';
import { Glyph } from './Glyph.tsx';

export interface RowContext {
  clockOffset: number;
  /** The next hero still to start, which gets the surface. */
  nextId: string | null;
  flash: Category | null;
  onMenu: (item: Ranked) => void;
}

function Tag({ event: e }: { event: OneCalEvent }) {
  if (e.category === 'sports') return e.meta.channel ? <span class="tag">{e.meta.channel}</span> : null;
  if (e.category === 'motorsport') return <span class="tag">{e.meta.session}</span>;
  if (e.category === 'earnings' && e.meta.when) {
    const label = e.meta.when === 'bmo' ? 'Before market open' : 'After market close';
    return (
      <abbr class="tag" title={label} aria-label={label}>
        {e.meta.when.toUpperCase()}
      </abbr>
    );
  }
  return null;
}

/** The title with each side's score beside its name. */
function Matchup({ event: e, live }: { event: OneCalEvent; live: LiveScore }) {
  const [first, second] = e.entities;
  return (
    <>
      {first} <b class="score">{live.scores[0]}</b> {e.title.includes(' v ') ? 'v' : 'at'} {second}{' '}
      <b class="score">{live.scores[1]}</b>
    </>
  );
}

interface Props extends RowContext {
  item: Ranked;
  state?: 'past' | 'preview';
}

export function Row({ item, state, clockOffset, nextId, flash, onMenu }: Props) {
  const { event, start, tier, live } = item;
  const next = !state && event.id === nextId;
  const compact = !next && (tier > 2 || state === 'preview');
  const detail = compact ? undefined : eventDetail(event);
  const launch = event.category === 'launch' && !compact && !state;
  const tbd = isUntimed(event);
  const menu = () => onMenu(item);

  const classes = ['row', `tier-${tier}`, compact && 'compact', next && 'next', state, flash === event.category && 'flash'];

  return (
    <li
      class={classes.filter(Boolean).join(' ')}
      data-row
      data-id={event.id}
      tabIndex={-1}
      onClick={(e) => {
        // The webcast link keeps its job.
        if (!(e.target as Element).closest('a')) menu();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.target !== e.currentTarget) return;
        e.preventDefault();
        menu();
      }}
      {...longPress(menu)}
    >
      <time dateTime={event.start_utc} aria-label={tbd ? 'Time to be decided' : formatFullTime(start)}>
        {tbd ? 'TBD' : formatTime(start)}
      </time>
      <Glyph category={event.category} league={event.subcategory} />
      <div class="body">
        {/* A button so screen readers announce the menu; its click is the row's. */}
        <button type="button" class="title" aria-haspopup="dialog">
          {live ? <Matchup event={event} live={live} /> : event.title}
          {event.category === 'earnings' && <span class="ticker"> {event.meta.ticker}</span>}
        </button>
        {detail && <span class="detail">{detail}</span>}
        {live && (
          <span class={`detail status-${live.state}`}>
            <span>
              {live.status}
              {live.state === 'live' && live.situation && <span class="situation">{live.situation}</span>}
            </span>
          </span>
        )}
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

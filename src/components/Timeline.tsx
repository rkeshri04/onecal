import { clusterTitle, OTHER_DAY_PART_NAMES, PART_NAMES } from '../lib/copy.ts';
import { formatFullTime, formatTime } from '../lib/dates.ts';
import { sharedLeague } from '../lib/sport.ts';
import type { Ranked } from '../lib/rank.ts';
import { isPast, type Entry, type Timeline as TimelineData } from '../lib/timeline.ts';
import { isUntimed } from '../lib/timing.ts';
import { Fold } from './Fold.tsx';
import { Chevron, Glyph } from './Glyph.tsx';
import { Row, type RowContext } from './Row.tsx';

interface Props extends RowContext {
  timeline: TimelineData;
  /** Null on any day but today. */
  now: number | null;
  /** True for days that are over. */
  over: boolean;
  open: ReadonlySet<string>;
  onToggle: (id: string) => void;
  preview: { heading: string; items: Ranked[] } | null;
}

export function Timeline({ timeline, now, over, open, onToggle, preview, ...context }: Props) {
  const { earlier, upcoming } = timeline;
  const names = now === null ? OTHER_DAY_PART_NAMES : PART_NAMES;

  const isOver = (item: Ranked) => over || (now !== null && isPast(item, now));

  const renderEntry = (entry: Entry) => {
    if (entry.kind === 'event') {
      return <Row key={entry.id} item={entry} {...(isOver(entry) ? { state: 'past' as const } : {})} {...context} />;
    }
    return (
      <Fold
        key={entry.id}
        id={entry.id}
        open={open.has(entry.id)}
        onToggle={onToggle}
        time={isUntimed(entry.items[0]!.event) ? 'TBD' : formatTime(entry.start)}
        glyph={<Glyph category={entry.category} league={sharedLeague(entry.items.map((r) => r.event.subcategory))} />}
        label={clusterTitle(entry)}
        class={`cluster ${entry.items.every(isOver) ? 'past' : ''} ${context.flash === entry.category ? 'flash' : ''}`}
      >
        {entry.items.map((item) => (
          <Row key={item.event.id} item={item} {...(isOver(item) ? { state: 'past' as const } : {})} {...context} />
        ))}
      </Fold>
    );
  };

  const live = now === null ? undefined : upcoming.find((s) => s.part === 'live');
  const later = live ? upcoming.filter((s) => s !== live) : upcoming;
  const earlierCount = earlier.reduce((n, e) => n + (e.kind === 'event' ? 1 : e.items.length), 0);

  const earlierButton = earlierCount > 0 && (
    <button
      type="button"
      class={open.has('earlier') ? 'open' : ''}
      data-row
      data-id="earlier"
      aria-expanded={open.has('earlier')}
      aria-controls="panel-earlier"
      onClick={() => onToggle('earlier')}
    >
      {earlierCount} earlier
      <Chevron />
    </button>
  );

  const earlierPanel = (
    <div class={`panel earlier ${open.has('earlier') ? 'open' : ''}`} id="panel-earlier" inert={!open.has('earlier')}>
      <ul>{earlier.map(renderEntry)}</ul>
    </div>
  );

  const renderSection = (section: TimelineData['upcoming'][number]) => {
    const isLive = section.part === 'live' && now !== null;
    return (
      <section key={section.part} class={isLive ? 'live-section' : undefined}>
        {isLive ? (
          <div class="now live-head">
            <h2>{names.live}</h2>
            <span class="now-time" aria-label={`Now, ${formatFullTime(now)}`}>
              {formatFullTime(now)}
            </span>
          </div>
        ) : (
          <h2>{names[section.part]}</h2>
        )}
        <ul>{section.entries.map(renderEntry)}</ul>
      </section>
    );
  };

  return (
    <>
      {now !== null && live && (
        <>
          {earlierCount > 0 && (
            <>
              <div class="earlier-bar">{earlierButton}</div>
              {earlierPanel}
            </>
          )}
          {renderSection(live)}
        </>
      )}

      {now !== null && !live && (
        <>
          {earlierPanel}
          <div class="now">
            <span aria-label={`Now, ${formatFullTime(now)}`}>{formatFullTime(now)}</span>
            <i aria-hidden="true" />
            {earlierButton}
          </div>
        </>
      )}

      {later.map(renderSection)}

      {later.length === 0 && (
        <p class="empty">{earlier.length || live ? 'Nothing else today.' : 'Nothing on this day.'}</p>
      )}

      {preview && preview.items.length > 0 && (
        <section class="preview">
          <h2>{preview.heading}</h2>
          <ul>
            {preview.items.map((item) => (
              <Row key={item.event.id} item={item} state="preview" {...context} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

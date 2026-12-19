import type { Category, OneCalEvent } from '../schema/event.ts';
import { longPress } from '../hooks/longPress.ts';
import { CATEGORY_NAMES, type Clause } from '../lib/copy.ts';
import { INTERESTS } from '../lib/prefs.ts';
import type { Ranked } from '../lib/rank.ts';
import { Countdown, WatchLink } from './Countdown.tsx';
import { Glyph } from './Glyph.tsx';
import { Chips } from './Settings.tsx';

interface SentenceProps {
  clauses: Clause[];
  quiet: string;
  slate: { id: string; text: string } | null;
  onJump: (id: string) => void;
}

export function Sentence({ clauses, quiet, slate, onJump }: SentenceProps) {
  const jump = (id: string, text: string) => (
    <a
      key={id}
      href={`#${id}`}
      onClick={(e) => {
        e.preventDefault();
        onJump(id);
      }}
    >
      {text}
    </a>
  );
  return (
    <>
      <p class="sentence">
        {clauses.length
          ? clauses.map((c) => (
              <>
                {jump(c.id, c.text)}
                {c.tail}
              </>
            ))
          : quiet}
      </p>
      {slate && <p class="slate">{jump(slate.id, slate.text)}</p>}
    </>
  );
}

const ORDER = Object.keys(CATEGORY_NAMES) as Category[];

interface PulseProps {
  events: OneCalEvent[];
  muted: Category[];
  onPick: (category: Category) => void;
  onMenu: (category: Category) => void;
}

/** Counts by category. Tap jumps to it; long-press or right-click mutes it. Muted ones stay, struck out. */
export function Pulse({ events, muted, onPick, onMenu }: PulseProps) {
  const counts = new Map<Category, number>();
  for (const { category } of events) counts.set(category, (counts.get(category) ?? 0) + 1);

  return (
    <nav class="pulse" aria-label="Jump to a category">
      {ORDER.filter((c) => counts.has(c)).map((c) => {
        const off = muted.includes(c);
        return (
          <button
            key={c}
            type="button"
            class={off ? 'muted' : ''}
            aria-label={`${CATEGORY_NAMES[c]}, ${counts.get(c)} events${off ? ', muted' : ''}`}
            onClick={() => (off ? onMenu(c) : onPick(c))}
            onKeyDown={(e) => {
              // M opens the menu for keyboard users.
              if (e.key.toLowerCase() === 'm') onMenu(c);
            }}
            {...longPress(() => onMenu(c))}
          >
            <Glyph category={c} decorative />
            {counts.get(c)}
          </button>
        );
      })}
    </nav>
  );
}

/** Asked once, on the first visit. */
export function Interests({ follows, onToggle, onDone }: {
  follows: string[];
  onToggle: (key: string) => void;
  onDone: () => void;
}) {
  return (
    <section class="interests" aria-labelledby="interests-title">
      <div>
        <h2 id="interests-title">Follow anything?</h2>
        <button type="button" onClick={onDone}>
          {follows.length ? 'Done' : 'Not now'}
        </button>
      </div>
      <Chips items={INTERESTS} pressed={follows} onToggle={onToggle} />
    </section>
  );
}

/** The next hero, shown in the summary column on wide screens. */
export function UpNext({ item, clockOffset }: { item: Ranked; clockOffset: number }) {
  return (
    <aside class="up-next" aria-label="Up next">
      <Glyph category={item.event.category} league={item.event.subcategory} />
      <div class="body">
        <span class="title">{item.event.title}</span>
        <span class="live">
          <Countdown event={item.event} clockOffset={clockOffset} />
          <WatchLink event={item.event} />
        </span>
      </div>
    </aside>
  );
}

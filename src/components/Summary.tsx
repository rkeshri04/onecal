import type { Category } from '../schema/event.ts';
import { CATEGORY_NAMES, type Clause } from '../lib/copy.ts';
import type { Ranked } from '../lib/rank.ts';
import { Countdown, WatchLink } from './Countdown.tsx';
import { Glyph } from './Glyph.tsx';

export function Sentence({ clauses, quiet, onJump }: { clauses: Clause[]; quiet: string; onJump: (id: string) => void }) {
  if (!clauses.length) return <p class="sentence">{quiet}</p>;
  return (
    <p class="sentence">
      {clauses.map((c) => (
        <>
          <a
            key={c.id}
            href={`#${c.id}`}
            onClick={(e) => {
              e.preventDefault();
              onJump(c.id);
            }}
          >
            {c.text}
          </a>
          {c.tail}
        </>
      ))}
    </p>
  );
}

const ORDER = Object.keys(CATEGORY_NAMES) as Category[];

export function Pulse({ ranked, onPick }: { ranked: Ranked[]; onPick: (category: Category) => void }) {
  const counts = new Map<Category, number>();
  for (const { event } of ranked) counts.set(event.category, (counts.get(event.category) ?? 0) + 1);

  return (
    <nav class="pulse" aria-label="Jump to a category">
      {ORDER.filter((c) => counts.has(c)).map((c) => (
        <button key={c} type="button" aria-label={`${CATEGORY_NAMES[c]}, ${counts.get(c)} events`} onClick={() => onPick(c)}>
          <Glyph category={c} decorative />
          {counts.get(c)}
        </button>
      ))}
    </nav>
  );
}

/** The next hero, shown in the summary column on wide screens. */
export function UpNext({ item, clockOffset }: { item: Ranked; clockOffset: number }) {
  return (
    <aside class="up-next" aria-label="Up next">
      <Glyph category={item.event.category} />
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

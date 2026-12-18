import { useState } from 'preact/hooks';
import type { Category } from '../schema/event.ts';
import type { UpdatePrefs } from '../hooks/usePrefs.ts';
import { CATEGORY_NAMES, explain, likeLabel, ratingNote, sourceName } from '../lib/copy.ts';
import { adjustments, likeKey, rate, ratingOf, teamKey, toggled, type Prefs, type Rating } from '../lib/prefs.ts';
import type { Ranked } from '../lib/rank.ts';
import { closeSheet, Sheet } from './Sheet.tsx';

interface Common {
  prefs: Prefs;
  update: UpdatePrefs;
  onClose: () => void;
}

const RATINGS: [Rating, string][] = [
  ['less', 'Less'],
  [null, 'Normal'],
  ['more', 'More'],
];

/** More, less, follow and "why is this here?" for one event. */
export function EventMenu({ item, now, prefs, update, onClose }: Common & { item: Ranked; now: number }) {
  const [why, setWhy] = useState(false);
  const { event } = item;
  const key = likeKey(event);
  const like = likeLabel(event);
  const rating = ratingOf(prefs, key);
  const followsTeam = event.category === 'sports' && event.entities.some((t) => prefs.follows.includes(teamKey(event, t)));

  const choose = (change: (prefs: Prefs) => Prefs) => (e: Event) => {
    closeSheet(e);
    update(change);
  };

  if (why) {
    const { lines, shown } = explain(item, adjustments(event, prefs), now);
    return (
      <Sheet title="Why is this here?" onClose={onClose}>
        <p class="note">{event.title}</p>
        <dl>
          {lines.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p class="note">{shown}.</p>
      </Sheet>
    );
  }

  return (
    <Sheet title={event.title} onClose={onClose}>
      {/* Stays open, so the choice and what it does can be seen. */}
      <h3 id="rating-title">{like}</h3>
      <div class="segments" role="group" aria-labelledby="rating-title">
        {RATINGS.map(([value, label]) => (
          <button key={label} type="button" aria-pressed={rating === value} onClick={() => update((p) => rate(p, key, value))}>
            {label}
          </button>
        ))}
      </div>
      <p class="note" aria-live="polite">
        {ratingNote(rating, followsTeam)}
      </p>
      {event.category === 'sports' &&
        event.entities.map((team) => {
          const follow = teamKey(event, team);
          return (
            <button key={team} type="button" class="action" onClick={choose((p) => ({ ...p, follows: toggled(p.follows, follow) }))}>
              {prefs.follows.includes(follow) ? 'Unfollow' : 'Follow'} {team}
            </button>
          );
        })}
      {event.links.source && (
        <a class="action" href={event.links.source} target="_blank" rel="noopener noreferrer">
          View on {sourceName(event.source)}
        </a>
      )}
      <button type="button" class="action" onClick={() => setWhy(true)}>
        Why is this here?
      </button>
    </Sheet>
  );
}

/** "Only this" and "mute this" for a category chip. */
export function CategoryMenu({ category, present, prefs, update, onClose }: Common & { category: Category; present: Category[] }) {
  const name = CATEGORY_NAMES[category];
  const muted = prefs.muted.includes(category);
  const choose = (next: (muted: Category[]) => Category[]) => (e: Event) => {
    closeSheet(e);
    update((p) => ({ ...p, muted: next(p.muted) }));
  };

  return (
    <Sheet title={name} onClose={onClose}>
      {!muted && present.length > 1 && (
        <button type="button" class="action" onClick={choose(() => (Object.keys(CATEGORY_NAMES) as Category[]).filter((c) => c !== category))}>
          Only show {name}
        </button>
      )}
      <button type="button" class="action" onClick={choose((list) => toggled(list, category))}>
        {muted ? 'Unmute' : 'Mute'} {name}
      </button>
      {prefs.muted.length > 0 && (
        <button type="button" class="action" onClick={choose(() => [])}>
          Show every category
        </button>
      )}
    </Sheet>
  );
}

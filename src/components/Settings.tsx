import type { Category } from '../schema/event.ts';
import type { UpdatePrefs } from '../hooks/usePrefs.ts';
import { CATEGORY_NAMES, followName, likeName } from '../lib/copy.ts';
import { FEED_LIST } from '../lib/feed-list.ts';
import { INTERESTS, MORE_INTERESTS, toggled, type Prefs } from '../lib/prefs.ts';
import { Sheet } from './Sheet.tsx';

export function Chips({ items, pressed, onToggle }: {
  items: [key: string, label: string][];
  pressed: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div class="chips">
      {items.map(([key, label]) => (
        <button key={key} type="button" aria-pressed={pressed.includes(key)} onClick={() => onToggle(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Choices made from a row's menu, each removable. */
function Removable({ title, keys, name, onRemove }: {
  title: string;
  keys: string[];
  name: (key: string) => string;
  onRemove: (key: string) => void;
}) {
  if (!keys.length) return null;
  return (
    <>
      <h3>{title}</h3>
      {keys.map((key) => (
        <button key={key} type="button" class="action" onClick={() => onRemove(key)}>
          {name(key)}
          <span>Remove</span>
        </button>
      ))}
    </>
  );
}

export function Settings({ prefs, update, onClose }: { prefs: Prefs; update: UpdatePrefs; onClose: () => void }) {
  const follow = (key: string) => update((p) => ({ ...p, follows: toggled(p.follows, key) }));
  const categories = Object.entries(CATEGORY_NAMES) as [Category, string][];
  const offered = [...INTERESTS, ...MORE_INTERESTS];
  const interests = new Set(offered.map(([key]) => key));

  return (
    <Sheet title="Settings" onClose={onClose}>
      <h3>Following</h3>
      <Chips items={offered} pressed={prefs.follows} onToggle={follow} />
      <Removable title="Teams" keys={prefs.follows.filter((k) => !interests.has(k))} name={followName} onRemove={follow} />

      <h3>Muted</h3>
      <Chips
        items={categories}
        pressed={prefs.muted}
        onToggle={(key) => update((p) => ({ ...p, muted: toggled(p.muted, key as Category) }))}
      />

      <Removable title="More of" keys={prefs.more} name={likeName} onRemove={(key) => update((p) => ({ ...p, more: toggled(p.more, key) }))} />
      <Removable title="Less of" keys={prefs.less} name={likeName} onRemove={(key) => update((p) => ({ ...p, less: toggled(p.less, key) }))} />

      <h3>Time zone</h3>
      <p class="note">{Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')}, from your device.</p>

      <h3>Add to your calendar</h3>
      <ul class="feeds">
        {FEED_LIST.map(({ slug, name }) => (
          <li key={slug}>
            <a class="action" href={`webcal://${location.host}/feeds/${slug}.ics`}>
              {name}
            </a>
          </li>
        ))}
      </ul>

      <p class="note">Your choices stay on this device.</p>
    </Sheet>
  );
}

import type { Mark } from '../lib/ruler.ts';
import { Glyph } from './Glyph.tsx';

const HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

interface Props {
  marks: Mark[];
  /** 0–1 down the day, or null away from today. */
  now: number | null;
  active: string | null;
  onPick: (id: string) => void;
}

/** A 24-hour strip of sky. Phones show only the colour; wider screens add hours and events. */
export function Ruler({ marks, now, active, onPick }: Props) {
  return (
    <div class="ruler" aria-hidden="true">
      <div class="scale">
        <div class="sky" />
        {HOURS.map((h) => (
          <span key={h} class="hour" style={{ '--at': h / 24 }}>
            {h}
          </span>
        ))}
        {marks.map((m) => (
          // Pointer shortcut only: keyboard users have the rows themselves (J and K).
          <button
            key={m.id}
            type="button"
            tabIndex={-1}
            class={`mark ${m.cluster ? `bar ${m.category}` : ''} ${active && m.ids.includes(active) ? 'active' : ''} ${m.lane ? 'extra' : ''}`}
            style={{ '--at': m.at, '--lane': m.lane }}
            onClick={() => onPick(m.id)}
          >
            {!m.cluster && <Glyph category={m.category} league={m.league} decorative />}
          </button>
        ))}
        {now !== null && <div class="ruler-now" style={{ '--at': now }} />}
      </div>
    </div>
  );
}

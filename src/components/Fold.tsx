import type { ComponentChildren } from 'preact';
import { Chevron } from './Glyph.tsx';

interface Props {
  id: string;
  open: boolean;
  onToggle: (id: string) => void;
  time: string;
  glyph: ComponentChildren;
  label: string;
  class: string;
  children: ComponentChildren;
}

/** A single row that grows in place to show the rows inside it. */
export function Fold({ id, open, onToggle, time, glyph, label, class: cls, children }: Props) {
  const panel = `panel-${id}`;
  return (
    <li class={`fold ${open ? 'open' : ''} ${cls}`}>
      <button type="button" class="row compact" data-row data-id={id} aria-expanded={open} aria-controls={panel} onClick={() => onToggle(id)}>
        <span class="time">{time}</span>
        {glyph}
        <span class="body">{label}</span>
        <Chevron />
      </button>
      <div class="panel" id={panel} inert={!open}>
        <ul>{children}</ul>
      </div>
    </li>
  );
}

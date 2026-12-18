import { useEffect, useRef } from 'preact/hooks';

interface Actions {
  day: (delta: number) => void;
  now: () => void;
}

/** Rows that are on screen, in reading order. */
const rows = () =>
  [...document.querySelectorAll<HTMLElement>('main [data-row]')].filter((el) => !el.closest('[inert]'));

function moveFocus(delta: number): void {
  const all = rows();
  const current = all.indexOf(document.activeElement as HTMLElement);
  const target = all[current < 0 ? 0 : Math.min(all.length - 1, Math.max(0, current + delta))];
  target?.focus();
}

/** ← → change day, J K move between rows, T jumps to now. Enter is native on buttons and opens a row's menu. */
export function useKeyboard(actions: Actions): void {
  const latest = useRef(actions);
  latest.current = actions;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowleft') latest.current.day(-1);
      else if (key === 'arrowright') latest.current.day(1);
      else if (key === 'j') moveFocus(1);
      else if (key === 'k') moveFocus(-1);
      else if (key === 't') latest.current.now();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

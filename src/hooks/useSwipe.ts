import { useRef } from 'preact/hooks';

/** Horizontal touch swipes. Pair with `touch-action: pan-y` so vertical scrolling is untouched. */
export function useSwipe(onSwipe: (delta: 1 | -1) => void) {
  const from = useRef<[x: number, y: number] | null>(null);
  return {
    onPointerDown: (e: PointerEvent) => {
      from.current = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null;
    },
    onPointerUp: (e: PointerEvent) => {
      if (!from.current) return;
      const dx = e.clientX - from.current[0];
      const dy = e.clientY - from.current[1];
      from.current = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    },
    onPointerCancel: () => {
      from.current = null;
    },
  };
}

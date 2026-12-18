/** Long-press on touch, right-click with a mouse. */
const HOLD_MS = 500;
const SLOP = 10;

// One press at a time, and it has to survive re-renders, so this lives outside components.
let timer: ReturnType<typeof setTimeout> | undefined;
let origin: [x: number, y: number] = [0, 0];
let opened = false;

const cancel = () => clearTimeout(timer);

export function longPress(open: () => void) {
  const fire = () => {
    cancel();
    if (!opened) open();
    opened = true;
  };

  return {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      opened = false;
      if (e.pointerType === 'mouse') return;
      origin = [e.clientX, e.clientY];
      timer = setTimeout(fire, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > SLOP) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e: Event) => {
      e.preventDefault();
      // Android sends this after its own long-press; a mouse or keyboard sends only this.
      fire();
      if ((e as PointerEvent).pointerType !== 'touch') opened = false;
    },
    /** Swallows the click that ends a long-press. */
    onClickCapture: (e: Event) => {
      if (!opened) return;
      opened = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

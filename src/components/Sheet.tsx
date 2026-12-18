import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/** Closes the sheet a control sits in, which also returns focus to whatever opened it. */
export const closeSheet = (e: Event) => (e.currentTarget as Element).closest('dialog')?.close();

interface Props {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
}

/** A modal that rises from the bottom on phones and sits centred on wider screens. */
export function Sheet({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Clicks count only if the press started in the sheet, so the release of the
  // long-press that opened it can't choose anything or close it.
  const pressed = useRef<EventTarget | null>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      class="sheet"
      aria-label={title}
      onClose={onClose}
      onPointerDownCapture={(e) => (pressed.current = e.target)}
      onClickCapture={(e) => {
        // Keyboard clicks have no press and a detail of 0.
        if (e.detail && !pressed.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => e.target === dialog.current && pressed.current === dialog.current && dialog.current?.close()}
    >
      <div class="sheet-body">
        <header>
          <h2>{title}</h2>
          <button type="button" class="action" onClick={closeSheet}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

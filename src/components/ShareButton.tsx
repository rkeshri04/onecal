import { useEffect, useState } from 'preact/hooks';
import { copyText } from '../lib/clipboard.ts';
import { dayPath } from '../lib/day-link.ts';
import { formatLongDay } from '../lib/dates.ts';
import { ShareGlyph } from './Glyph.tsx';

const TOAST_MS = 2400;

/** Shares a link to the day on screen: the share sheet on touch devices, else a copy. */
export function ShareButton({ date }: { date: Date }) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(''), TOAST_MS);
    return () => clearTimeout(id);
  }, [message]);

  const share = async () => {
    const url = location.origin + dayPath(date);
    // Desktop share panels are clumsy for a link; there, copying is what people expect.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      // Closing the sheet rejects, and needs no message.
      await navigator.share({ title: `OneCal: ${formatLongDay(date)}`, url }).catch(() => {});
      return;
    }
    setMessage((await copyText(url)) ? 'Link copied' : "Couldn't copy the link");
  };

  return (
    <>
      <button type="button" class="tool share" aria-label="Share this day" onClick={share}>
        <ShareGlyph />
      </button>
      <p class="toast" role="status">
        {message}
      </p>
    </>
  );
}

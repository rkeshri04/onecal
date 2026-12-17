import { useEffect, useState } from 'preact/hooks';

/** The current time, refreshed at each minute boundary and when the tab comes back. */
export function useClock(offset: number): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const t = Date.now() + offset;
      setNow(t);
      timer = setTimeout(tick, 60_000 - (t % 60_000));
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [offset]);
  return now;
}

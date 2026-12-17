import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Category, EventFile } from '../schema/event.ts';
import { daySentence, quietSentence } from '../lib/copy.ts';
import { bucketByDay } from '../lib/data.ts';
import { addDays, dayFraction, dayKey, formatLongDay, formatWeekdayLong, startOfDay } from '../lib/dates.ts';
import { readParams } from '../lib/params.ts';
import { rankDay, topEvents } from '../lib/rank.ts';
import { rulerMarks } from '../lib/ruler.ts';
import { buildTimeline, type Entry } from '../lib/timeline.ts';
import { useClock } from '../hooks/useClock.ts';
import { useKeyboard } from '../hooks/useKeyboard.ts';
import { useSky } from '../hooks/useSky.ts';
import { useSwipe } from '../hooks/useSwipe.ts';
import { DaySwitcher } from './DaySwitcher.tsx';
import { Ruler } from './Ruler.tsx';
import { Pulse, Sentence, UpNext } from './Summary.tsx';
import { Timeline } from './Timeline.tsx';

const FLASH_MS = 1400;
const FOLD_MS = 220;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const scrollToElement = (el: Element | null | undefined, block: ScrollLogicalPosition) =>
  el?.scrollIntoView({ block, behavior: reducedMotion() ? 'auto' : 'smooth' });

const contains = (entry: Entry, id: string) =>
  entry.id === id || (entry.kind === 'cluster' && entry.items.some((r) => r.event.id === id));

export default function App() {
  const [params] = useState(() => readParams(location.search));
  const [file, setFile] = useState<EventFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const [flash, setFlash] = useState<Category | null>(null);
  const main = useRef<HTMLElement>(null);

  const now = useClock(params.clockOffset);
  useSky(now);

  useEffect(() => {
    fetch(`/data/${params.fixture}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<EventFile>) : Promise.reject(new Error(r.statusText))))
      .then(setFile, () => setFailed(true));
  }, [params.fixture]);

  const todayKey = dayKey(new Date(now));
  const today = useMemo(() => startOfDay(new Date(now)), [todayKey]);
  const days = useMemo(() => file && bucketByDay(file, today), [file, today]);

  const offsets = days ? [-1, 0, 1, 2, 3, 4, 5, 6].filter((n) => days.has(dayKey(addDays(today, n)))) : [0];
  const min = Math.min(0, ...offsets);
  const max = Math.max(0, ...offsets);

  const date = addDays(today, offset);
  const isToday = offset === 0;
  const events = days?.get(dayKey(date)) ?? [];
  const ranked = useMemo(() => rankDay(events, now), [days, offset, now]);
  const timeline = useMemo(() => buildTimeline(ranked, isToday ? now : null), [ranked, isToday, now]);
  const marks = useMemo(() => rulerMarks([...timeline.earlier, ...timeline.upcoming.flatMap((s) => s.entries)]), [timeline]);

  const following = useMemo(() => {
    const nextDate = addDays(date, 1);
    const items = topEvents(rankDay(days?.get(dayKey(nextDate)) ?? [], now), 3);
    return { heading: isToday ? 'Tomorrow' : formatWeekdayLong(nextDate), items };
  }, [days, offset, now]);

  const heroes = ranked.filter((r) => r.tier === 1);
  const next = isToday ? (heroes.find((r) => r.start > now && r.event.time_precision !== 'tbd') ?? null) : null;

  const changeDay = useCallback(
    (to: number) => {
      if (to < min || to > max || to === offset) return;
      setOffset(to);
      setOpen(new Set());
      // Narrow screens scroll the page; wide ones scroll the timeline.
      scrollTo({ top: 0 });
      main.current?.scrollTo({ top: 0 });
      if (!reducedMotion()) {
        const from = to > offset ? '24px' : '-24px';
        main.current?.animate([{ translate: from }, { translate: '0' }], { duration: 220, easing: 'ease-out' });
      }
    },
    [offset, min, max],
  );

  const toggle = useCallback((id: string) => {
    setOpen((was) => {
      const set = new Set(was);
      if (!set.delete(id)) set.add(id);
      return set;
    });
  }, []);

  /** Opens whatever hides the row, then scrolls to it and focuses it. */
  const reveal = (id: string, block: ScrollLogicalPosition = 'center') => {
    const needed: string[] = [];
    if (timeline.earlier.some((e) => contains(e, id))) needed.push('earlier');
    const all = [...timeline.earlier, ...timeline.upcoming.flatMap((s) => s.entries)];
    const cluster = all.find((e) => e.id !== id && contains(e, id));
    if (cluster) needed.push(cluster.id);
    const closed = needed.filter((key) => !open.has(key));
    if (closed.length) setOpen(new Set([...open, ...closed]));

    setTimeout(
      () => {
        const el = main.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
        el?.focus({ preventScroll: true });
        scrollToElement(el, block);
      },
      closed.length ? FOLD_MS : 0,
    );
  };

  const pickCategory = (category: Category) => {
    const ofCategory = (e: Entry) => (e.kind === 'event' ? e.event.category : e.category) === category;
    const upcoming = timeline.upcoming.flatMap((s) => s.entries);
    const target = upcoming.find(ofCategory) ?? timeline.earlier.find(ofCategory);
    if (target) reveal(target.id);
    setFlash(category);
  };

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(id);
  }, [flash]);

  const jumpToNow = () => {
    changeDay(0);
    requestAnimationFrame(() => {
      const line = main.current?.querySelector('.now');
      scrollToElement(line, 'start');
      const rows = [...(main.current?.querySelectorAll<HTMLElement>('section [data-row]') ?? [])];
      rows.find((el) => !el.closest('[inert]'))?.focus({ preventScroll: true });
    });
  };

  useKeyboard({ day: (delta) => changeDay(offset + delta), now: jumpToNow });
  const swipe = useSwipe((delta) => changeDay(offset + delta));

  /** The one opening moment: the now marker travels down from midnight. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (!days || opened.current) return;
    opened.current = true;
    if (reducedMotion()) return;
    const timing = { duration: 600, easing: 'ease-out' };
    const line = main.current?.querySelector('.now');
    line?.animate([{ translate: `0 ${-line.getBoundingClientRect().top}px` }, { translate: '0 0' }], timing);
    document.querySelector('.ruler-now')?.animate([{ top: '0%' }, {}], timing);
  }, [days]);

  /** Rows inside a cluster share the cluster's bar on the ruler. */
  const linkRow = (e: Event) => {
    const target = e.target as Element;
    const row = target.closest('.cluster')?.querySelector<HTMLElement>('[data-id]') ?? target.closest<HTMLElement>('[data-id]');
    setActive(row?.dataset['id'] ?? null);
  };

  if (failed) return <p class="status">Events couldn't be loaded. Check your connection and reload.</p>;
  if (!days) return null;

  const clauses = daySentence(heroes.sort((a, b) => a.start - b.start), now);
  const headline = topEvents(following.items, 1)[0];
  const quiet = events.length
    ? quietSentence(
        isToday ? 'today' : `on ${formatWeekdayLong(date)}`,
        headline ? { label: following.heading, event: headline } : null,
      )
    : 'Nothing on this day.';

  return (
    <>
      <Ruler marks={marks} now={isToday ? dayFraction(now) : null} active={active} onPick={reveal} />
      <div class="page">
        <div class="summary">
          <header>
            <h1>{formatLongDay(date)}</h1>
            <DaySwitcher today={today} offset={offset} min={min} max={max} onChange={changeDay} />
          </header>
          <Sentence clauses={clauses} quiet={quiet} onJump={reveal} />
          <Pulse ranked={ranked} onPick={pickCategory} />
          {next && <UpNext item={next} clockOffset={params.clockOffset} />}
        </div>
        <main ref={main} onPointerOver={linkRow} onFocusIn={linkRow} onPointerLeave={() => setActive(null)} {...swipe}>
          <Timeline
            timeline={timeline}
            now={isToday ? now : null}
            over={offset < 0}
            open={open}
            onToggle={toggle}
            preview={following}
            clockOffset={params.clockOffset}
            nextId={next?.event.id ?? null}
            flash={flash}
          />
        </main>
      </div>
    </>
  );
}

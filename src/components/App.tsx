import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Category } from '../schema/event.ts';
import { daySentence, freshnessNotice, quietSentence, slateNote } from '../lib/copy.ts';
import { bucketByDay, shiftToToday } from '../lib/data.ts';
import {
  addDays,
  dayFraction,
  dayKey,
  daysBetween,
  formatLongDay,
  formatWeekdayLong,
  startOfDay,
} from '../lib/dates.ts';
import { dayPath, isAppPath } from '../lib/day-link.ts';
import { readParams } from '../lib/params.ts';
import { withScores } from '../lib/live.ts';
import { toggled } from '../lib/prefs.ts';
import { rankDay, topEvents, type Ranked } from '../lib/rank.ts';
import { rulerMarks } from '../lib/ruler.ts';
import { buildTimeline, type Entry } from '../lib/timeline.ts';
import { isUntimed } from '../lib/timing.ts';
import { useClock } from '../hooks/useClock.ts';
import { useEvents } from '../hooks/useEvents.ts';
import { useKeyboard } from '../hooks/useKeyboard.ts';
import { useLiveScores } from '../hooks/useLiveScores.ts';
import { usePrefs } from '../hooks/usePrefs.ts';
import { useSky } from '../hooks/useSky.ts';
import { useSwipe } from '../hooks/useSwipe.ts';
import { DaySwitcher } from './DaySwitcher.tsx';
import { SettingsGlyph } from './Glyph.tsx';
import { CategoryMenu, EventMenu } from './Menus.tsx';
import { NotFound } from './NotFound.tsx';
import { Ruler } from './Ruler.tsx';
import { Settings } from './Settings.tsx';
import { ShareButton } from './ShareButton.tsx';
import { Interests, Pulse, Sentence, UpNext } from './Summary.tsx';
import { Timeline } from './Timeline.tsx';

const FLASH_MS = 1400;
const FOLD_MS = 220;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const scrollToElement = (el: Element | null | undefined, block: ScrollLogicalPosition) =>
  el?.scrollIntoView({ block, behavior: reducedMotion() ? 'auto' : 'smooth' });

const contains = (entry: Entry, id: string) =>
  entry.id === id || (entry.kind === 'cluster' && entry.items.some((r) => r.event.id === id));

/** Keeps the address shareable as the day changes. The testing switches stay. */
const showInAddressBar = (date: Date | null) => {
  history.replaceState(null, '', (date ? dayPath(date) : '/') + location.search);
  document.title = date ? `OneCal: ${formatLongDay(date)}` : 'OneCal';
};

type OpenSheet = { item: Ranked } | { category: Category } | 'settings' | null;

export default function App() {
  return isAppPath(location.pathname) ? <Days /> : <NotFound />;
}

function Days() {
  const [params] = useState(() => readParams(location));
  const [prefs, update] = usePrefs();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [offset, setOffset] = useState(() =>
    params.day ? daysBetween(new Date(Date.now() + params.clockOffset), params.day) : 0,
  );
  /** The linked day that the data doesn't cover. */
  const [missing, setMissing] = useState<string | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const [flash, setFlash] = useState<Category | null>(null);
  const main = useRef<HTMLElement>(null);

  const now = useClock(params.clockOffset);
  useSky(now);

  const todayKey = dayKey(new Date(now));
  const today = useMemo(() => startOfDay(new Date(now)), [todayKey]);
  const { file, failed, offline } = useEvents(params.fixture, todayKey);
  const days = useMemo(
    () => file && bucketByDay('anchor' in file ? shiftToToday(file.events, file.anchor, today) : file.events),
    [file, today],
  );

  // Fixture games are made up, so there are no scores to ask for.
  const scores = useLiveScores(params.fixture ? null : (file?.events ?? null), now);

  const offsets = days ? [-1, 0, 1, 2, 3, 4, 5, 6].filter((n) => days.has(dayKey(addDays(today, n)))) : [0];
  const min = Math.min(0, ...offsets);
  const max = Math.max(0, ...offsets);

  useLayoutEffect(() => {
    if (!days || (offset >= min && offset <= max)) return;
    setMissing(formatLongDay(addDays(today, offset)));
    setOffset(0);
    showInAddressBar(null);
  }, [days]);

  const date = addDays(today, offset);
  const isToday = offset === 0;
  const events = days?.get(dayKey(date)) ?? [];
  const ranked = useMemo(() => withScores(rankDay(events, now, prefs), scores), [days, offset, now, prefs, scores]);
  const timeline = useMemo(() => buildTimeline(ranked, isToday ? now : null), [ranked, isToday, now]);
  const marks = useMemo(() => rulerMarks([...timeline.earlier, ...timeline.upcoming.flatMap((s) => s.entries)]), [timeline]);

  const following = useMemo(() => {
    const nextDate = addDays(date, 1);
    const items = topEvents(rankDay(days?.get(dayKey(nextDate)) ?? [], now, prefs), 3);
    return { heading: isToday ? 'Tomorrow' : formatWeekdayLong(nextDate), items };
  }, [days, offset, now, prefs]);

  const heroes = ranked.filter((r) => r.tier === 1);
  const next = isToday ? (heroes.find((r) => r.start > now && !isUntimed(r.event)) ?? null) : null;

  const changeDay = useCallback(
    (to: number) => {
      if (to < min || to > max || to === offset) return;
      setOffset(to);
      setMissing(null);
      showInAddressBar(to === 0 ? null : addDays(today, to));
      setOpen(new Set());
      // Narrow screens scroll the page; wide ones scroll the timeline.
      scrollTo({ top: 0 });
      main.current?.scrollTo({ top: 0 });
      if (!reducedMotion()) {
        const from = to > offset ? '24px' : '-24px';
        main.current?.animate([{ translate: from }, { translate: '0' }], { duration: 220, easing: 'ease-out' });
      }
    },
    [offset, min, max, today],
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
      const visible = rows.filter((el) => !el.closest('[inert]'));
      const after = line
        ? visible.find((el) => Boolean(line.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))
        : undefined;
      (after ?? visible[0])?.focus({ preventScroll: true });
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
    const line = main.current?.querySelector('.now:not(.live-head)');
    line?.animate([{ translate: `0 ${-line.getBoundingClientRect().top}px` }, { translate: '0 0' }], timing);
    document.querySelector('.ruler-now')?.animate([{ top: '0%' }, {}], timing);
  }, [days]);

  const openMenu = useCallback((item: Ranked) => setSheet({ item }), []);
  const closeMenu = useCallback(() => setSheet(null), []);
  const follow = (key: string) => update((p) => ({ ...p, follows: toggled(p.follows, key) }));

  /** Rows inside a cluster share the cluster's bar on the ruler. */
  const linkRow = (e: Event) => {
    const target = e.target as Element;
    const row = target.closest('.cluster')?.querySelector<HTMLElement>('[data-id]') ?? target.closest<HTMLElement>('[data-id]');
    setActive(row?.dataset['id'] ?? null);
  };

  if (failed) return <p class="status">Events couldn't be loaded. Check your connection and reload.</p>;
  if (!file || !days) return null;

  const dayName = isToday ? 'today' : `on ${formatWeekdayLong(date)}`;
  const clauses = daySentence(heroes.sort((a, b) => a.start - b.start), now, dayName);
  const notice = 'sources' in file ? freshnessNotice(file.sources, file.generated_at, now, offline) : null;
  const present = [...new Set(events.map((e) => e.category))];
  const headline = topEvents(following.items, 1)[0];
  const quiet = events.length
    ? quietSentence(dayName, headline ? { label: following.heading, event: headline } : null)
    : 'Nothing on this day.';

  return (
    <>
      <Ruler marks={marks} now={isToday ? dayFraction(now) : null} active={active} onPick={reveal} />
      <div class="page">
        <div class="summary">
          <header>
            <h1>{formatLongDay(date)}</h1>
            <ShareButton date={date} />
            <button type="button" class="tool" aria-label="Settings" onClick={() => setSheet('settings')}>
              <SettingsGlyph />
            </button>
            <DaySwitcher today={today} offset={offset} min={min} max={max} onChange={changeDay} />
          </header>
          <Sentence clauses={clauses} quiet={quiet} slate={slateNote(ranked)} onJump={reveal} />
          {missing && <p class="notice">{missing} isn't available. Showing today.</p>}
          {notice && <p class="notice">{notice}</p>}
          <Pulse events={events} muted={prefs.muted} onPick={pickCategory} onMenu={(category) => setSheet({ category })} />
          {!prefs.asked && (
            <Interests follows={prefs.follows} onToggle={follow} onDone={() => update((p) => ({ ...p, asked: true }))} />
          )}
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
            onMenu={openMenu}
          />
        </main>
      </div>
      {sheet === 'settings' && <Settings prefs={prefs} update={update} onClose={closeMenu} />}
      {sheet && sheet !== 'settings' && 'item' in sheet && (
        <EventMenu
          // Ranked again if a choice made in the sheet moved it.
          item={[...ranked, ...following.items].find((r) => r.event.id === sheet.item.event.id) ?? sheet.item}
          now={now}
          prefs={prefs}
          update={update}
          onClose={closeMenu}
        />
      )}
      {sheet && sheet !== 'settings' && 'category' in sheet && (
        <CategoryMenu category={sheet.category} present={present} prefs={prefs} update={update} onClose={closeMenu} />
      )}
    </>
  );
}

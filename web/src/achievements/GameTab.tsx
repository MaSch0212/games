// A game's tab: what is earned in it, buttons that jump to a section, and a card per section. The buttons stay in reach
// while the page scrolls: once their card is out of sight, a row of them stands below the bar.
import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { layout } from '../shared/layout';
import { calm } from '../shared/motion';
import { Card } from '../shared/ui/Card';
import type { GameName } from './AchievementsPage';
import { countOf, fmt, Items, Ring, Total, type Opened } from './parts';
import type { Def, Source } from './store';
import { t } from './strings';
import type { Stats } from './sync';

type Section = { id: string; title: string; short: string; defs: Def[] };

/** Parts the sections (by how many achievements each has) into two columns of about the same height; the first stays under the buttons. */
export function twoColumns(sizes: number[]): [number[], number[]] {
  const cols: [number[], number[]] = [[], []], tall = [3.5, 0]; // the total and the buttons, in achievements
  sizes.forEach((n, i) => {
    const c = i === 0 || tall[0] <= tall[1] ? 0 : 1;
    cols[c].push(i);
    tall[c] += n + 1;
  });
  return cols;
}

/**
 * Which section is being read: the one that reached the line below the bar last; at the page's end the last one, which
 * may never get up there. Until the first has reached it, that one: in two columns another begins above it, beside the
 * buttons. `tops`: where each begins and ends on the screen, in the order of the buttons.
 */
export function sectionAt(tops: { id: string; top: number; bottom: number }[], line: number, atEnd: boolean): string {
  if (atEnd) return tops[tops.length - 1].id;
  const up = tops.filter((s) => s.top <= line + 1), there = up.filter((s) => s.bottom > line);
  if (!up.includes(tops[0])) return tops[0].id;
  return (there.length ? there.reduce((a, b) => (b.top > a.top ? b : a)) : up.at(-1)!).id;
}

function Jumps(props: { sections: Section[]; here: string; onJump: (id: string) => void; row?: boolean }) {
  let nav!: HTMLElement;
  createEffect(() => { // in a row the marked one is always in sight
    const on = nav.querySelector<HTMLElement>(`[data-section="${props.here}"]`);
    if (props.row && on) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  });
  return (
    <nav class="ui-ach-jumps" aria-label={t('sections')} ref={nav}>
      <For each={props.sections}>{(s) => {
        const c = () => countOf(s.defs);
        return (
          <button type="button" class="ui-ach-jump" data-section={s.id} aria-current={props.here === s.id ? 'true' : undefined}
            aria-label={`${s.title}, ${t('progress', { n: fmt(c().done), goal: fmt(c().total) })}`} onClick={() => props.onJump(s.id)}>
            {s.short}<small>{fmt(c().done)}/{fmt(c().total)}</small>
          </button>
        );
      }}</For>
    </nav>
  );
}

const ROW = 68; // px: the row of buttons below the bar, and a little room

export function GameTab(props: { source: Source; game: GameName; stats: Stats | null | undefined; opened: Opened }) {
  const s = props.source;
  const sections: Section[] = s.groups.map((g) => ({ id: g.id, title: g.title(), short: g.short?.() ?? g.title(), defs: s.defs.filter((d) => d.group === g.id) })).filter((g) => g.defs.length);
  const [here, setHere] = createSignal(sections[0]?.id ?? ''), [away, setAway] = createSignal(false);
  const heads = new Map<string, HTMLElement>();
  let root!: HTMLDivElement, buttons!: HTMLDivElement, row!: HTMLDivElement;
  let jumped = ''; // stays marked until the player scrolls: the last sections cannot get up to the line
  const box = () => root.closest<HTMLElement>('.ui-page-over'); // over a level that scrolls, not the page
  /** Where the row sticks: the style sheet alone says it (below the bar, and below a holiday's lights). */
  const under = () => { const el = box(); return (el ? el.getBoundingClientRect().top + el.clientTop : 0) + (parseFloat(getComputedStyle(row).top) || 0); };
  const card = (id: string) => heads.get(id)?.closest('.ui-card')?.getBoundingClientRect();

  const look = () => {
    const end = under(), el = box() ?? document.documentElement;
    setAway(buttons.getBoundingClientRect().bottom < end);
    const tops = sections.flatMap((x) => { const r = card(x.id); return r ? [{ id: x.id, top: r.top, bottom: r.bottom }] : []; });
    if (tops.length) setHere(jumped || sectionAt(tops, end + ROW, el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2));
  };
  const jump = (id: string) => {
    const to = card(id);
    if (!to) return;
    jumped = id;
    setHere(id);
    (box() ?? window).scrollBy({ top: to.top - under() - ROW, behavior: calm() ? 'auto' : 'smooth' });
    heads.get(id)!.focus({ preventScroll: true }); // reading and Tab go on there
  };
  onMount(() => {
    const scrolls = box() ?? window, free = () => { jumped = ''; };
    const BY_HAND = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
    scrolls.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    for (const e of BY_HAND) window.addEventListener(e, free, { passive: true, capture: true });
    onCleanup(() => {
      scrolls.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
      for (const e of BY_HAND) window.removeEventListener(e, free, { capture: true });
    });
    look();
  });

  const Sections = (p: { at: number[] }) => (
    <For each={p.at}>{(i) => {
      const x = sections[i];
      return <Items list={s.game} title={x.title} defs={x.defs} stats={props.stats} opened={props.opened} counted dots ref={(el) => heads.set(x.id, el)} />;
    }}</For>
  );
  const Top = () => (
    <>
      <Total defs={s.defs} picture={<Ring game={s.game} icon={props.game.icon} value={((c) => (c.tiers ? c.earned / c.tiers : 0))(countOf(s.defs))} size={76} />} />
      <div ref={buttons}><Card class="ui-ach-jump-card"><Jumps sections={sections} here={here()} onJump={jump} /></Card></div>
    </>
  );
  const wide = () => layout() !== 'phone';
  const cols = twoColumns(sections.map((x) => x.defs.length));
  return (
    <div class="ui-ach-tab" ref={root}>
      <div class="ui-ach-row" ref={row}><Show when={away()}><Jumps sections={sections} here={here()} onJump={jump} row /></Show></div>
      <Show when={wide()} fallback={<div class="ui-ach-col"><Top /><Sections at={sections.map((_, i) => i)} /></div>}>
        <div class="ui-ach-cols">
          <div class="ui-ach-col"><Top /><Sections at={cols[0]} /></div>
          <div class="ui-ach-col"><Sections at={cols[1]} /></div>
        </div>
      </Show>
      <Show when={props.stats}><p class="ui-ach-note">{t('statsNote')}</p></Show>
    </div>
  );
}

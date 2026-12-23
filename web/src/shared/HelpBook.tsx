// A game's help: its topics (the basics, the controls, each feature; in Hive also the solving techniques), each a few
// cards with a small scene and a line about it. One component for every game, laid out by the room there is:
//
//   a phone         the whole screen. A contents list first (topics; tabs where the help has two halves), then a
//                   reader with nothing in it but the card: the scene, its words, Back and Next. On its side, the
//                   scene stands beside the words.
//   tablet, desktop a large dialog: the list stays at the left, the reader beside it. Where a card has steps and
//                   there is room, the steps already read stay in view and the ones not reached yet stay blank.
//
// `contents` is the help a player opens to look something up. Without it the help opened by itself (a first level, a
// new feature): only its cards, no list, counted in the header, and it ends with the done button. `start` opens the
// reader at a topic (and card), as a tip does.
//
// Next goes through a card's steps, then the topic's cards, then the next topic; ← → and a swipe do the same, ↑ ↓
// change topic, Escape closes it (one opened by itself is skipped with it; a tap beside that one does nothing). It waits
// for the first start's own dialogs. Only the card shown exists, so only its scene runs.
import { createEffect, createMemo, createSignal, For, type JSX, on, Show } from 'solid-js';
import { firstStartDone } from './BetaNotice';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { layout } from './layout';
import { Button } from './ui/Button';
import { Choice } from './ui/Choice';
import { Dialog } from './ui/Dialog';
import { Toggle } from './ui/Toggle';
import './help-book.css';

const { t } = createI18n({
  en: { back: 'Back', next: 'Next', close: 'Close', skip: 'Skip', topics: 'All topics', cards: '{n} cards', of: '{k} of {n}', step: 'Step', ofN: 'of {n}', nextIs: 'Next: {label}' },
  de: { back: 'Zurück', next: 'Weiter', close: 'Schließen', skip: 'Überspringen', topics: 'Alle Themen', cards: '{n} Karten', of: '{k} von {n}', step: 'Schritt', ofN: 'von {n}', nextIs: 'Weiter: {label}' },
});

/**
 * A card. title: its own name (an example's); the topic's otherwise. tag: a word before the line over the title
 * ("New"). scene: what plays in the box (it gets the step shown). body: its words. steps: sentences that Next goes
 * through one by one. about: lines under the steps (what the technique is, where it starts).
 */
export type HelpCard = { title?: string; tag?: string; scene?: (step: () => number) => JSX.Element; body?: () => JSX.Element; steps?: string[]; about?: () => JSX.Element };
/** A topic of the list. tier: its difficulty (1–5), which colours its number. note: a line under its name. */
export type HelpTopic = { id: string; label: string; tier?: number; note?: string; cards: HelpCard[] };
/** A half of the help (a choice where there are two). short: its name where the list is narrow. more: a line under its topics. */
export type HelpGroup = { id: string; label: string; short?: string; more?: string; topics: HelpTopic[] };

/** A setting on a card (the arrow buttons, the left hand): its words and the switch. */
export const HelpSwitch = (props: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <div class="ui-help-switch"><span aria-hidden="true">{props.label}</span><Toggle label={props.label} on={props.on} onChange={props.onChange} /></div>
);

export function HelpBook(props: {
  title: string; groups: HelpGroup[]; contents?: boolean; start?: { topic: string; card?: number };
  doneLabel: string; onClose: () => void; closable?: boolean;
}) {
  const groups = props.groups.filter((g) => g.topics.some((tp) => tp.cards.length));
  const due = firstStartDone();
  /** Room for the list beside the reader. */
  const wide = () => layout() !== 'phone' && layout() !== 'phone-side';
  // (narrowed or turned, the reader may make way for the list, and its button with the focus goes)
  createEffect(on(wide, () => { if (inside?.isConnected && !inside.contains(document.activeElement)) focus(); }, { defer: true }));

  // where the reader stands: group, topic, card, and the card's step
  const found = () => {
    for (let g = 0; g < groups.length; g++) {
      const ti = groups[g].topics.findIndex((tp) => tp.id === props.start?.topic);
      if (ti >= 0) return { g, ti, ci: Math.min(Math.max(0, props.start?.card ?? 0), groups[g].topics[ti].cards.length - 1) };
    }
    return null;
  };
  const first = found();
  const [pos, setPos] = createSignal(first ?? { g: 0, ti: 0, ci: 0 });
  const [step, setStep] = createSignal(0);
  const [tab, setTab] = createSignal(pos().g); // the half the list shows (a phone's list can be on the other one)
  const [view, setView] = createSignal<'contents' | 'reader'>(props.contents && !first ? 'contents' : 'reader');
  const listed = () => !!props.contents && (wide() || view() === 'contents');
  const reading = () => wide() || view() === 'reader' || !props.contents;

  const group = () => groups[pos().g];
  const topic = () => group().topics[pos().ti];
  const card = () => topic().cards[pos().ci];
  const stepsOf = (c: HelpCard | undefined) => Math.max(1, c?.steps?.length ?? 1);
  /** The cards Next goes through: the half the reader is in, topic after topic. */
  const flat = createMemo(() => group().topics.flatMap((tp, ti) => tp.cards.map((_, ci) => ({ ti, ci }))));
  const at = () => flat().findIndex((p) => p.ti === pos().ti && p.ci === pos().ci);
  const atStart = () => at() === 0 && step() === 0;
  const atEnd = () => at() === flat().length - 1 && step() === stepsOf(card()) - 1;
  /** The topic the next press of Next leaves for, if it leaves this one. */
  const leavingFor = () => (step() === stepsOf(card()) - 1 && pos().ci === topic().cards.length - 1 ? group().topics[pos().ti + 1] : undefined);

  let primary: HTMLElement | undefined, inside: HTMLDivElement | undefined;
  // the button that leads on has the focus, in the list what is around it all (so the arrow keys reach `onKey`)
  const lead = (el: HTMLElement) => { el.dataset.autofocus = ''; primary = el; };
  const focus = () => queueMicrotask(() => (primary?.isConnected ? primary : inside)?.focus());
  const open = (g: number, ti: number, ci = 0, st = 0, refocus = true) => {
    const tp = groups[g]?.topics[ti];
    if (!tp) return;
    setPos({ g, ti, ci: Math.min(ci, tp.cards.length - 1) });
    setStep(Math.min(st, stepsOf(tp.cards[Math.min(ci, tp.cards.length - 1)]) - 1));
    setTab(g); setView('reader');
    if (refocus) focus();
  };
  /** A step on (1) or back (-1): within the card, then to the next card's first step or the one before's last. */
  const turn = (d: 1 | -1) => {
    if (!reading()) return;
    const st = step() + d;
    if (st >= 0 && st < stepsOf(card())) { setStep(st); focus(); return; }
    const to = flat()[at() + d];
    if (!to) return;
    open(pos().g, to.ti, to.ci, d > 0 ? 0 : stepsOf(group().topics[to.ti].cards[to.ci]) - 1);
  };
  const pickTab = (g: number) => { setTab(g); if (wide() && g !== pos().g) open(g, 0, 0, 0, false); }; // (the focus stays on the choice, for its arrow keys)

  // the line over the title: where the card belongs, and which one of how many it is
  const over = () => {
    const c = card(), n = topic().cards.length;
    if (props.contents) {
      const base = c.title ? topic().label : group().label;
      return n > 1 ? `${base} · ${t('of', { k: pos().ci + 1, n })}` : base;
    }
    // (by itself: the help's own name stands here, unless the card's title already says the same)
    const base = c.title ? `${props.title} · ${topic().label}` : props.title === topic().label ? '' : props.title;
    const count = flat().length > 1 ? t('of', { k: at() + 1, n: flat().length }) : '';
    return [base, count].filter(Boolean).join(' · ');
  };
  /** A topic whose cards have names of their own (examples): they are listed under it while it is the one read. */
  const named = (tp: HelpTopic) => (tp.cards.length > 1 && tp.cards.every((c) => c.title) ? tp.cards : []);

  let down: [number, number] | null = null;
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (reading()) { e.preventDefault(); e.stopPropagation(); turn(e.key === 'ArrowRight' ? 1 : -1); } }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && props.contents && wide()) {
      const to = pos().ti + (e.key === 'ArrowDown' ? 1 : -1);
      if (group().topics[to]) { e.preventDefault(); e.stopPropagation(); open(pos().g, to); }
    }
  };
  // the way out before the end: the help a player opened closes; what the game opened by itself can be skipped (while
  // there is more than the last card to skip)
  const Close = () => (
    <Show when={props.closable} fallback={<Show when={!props.contents && !atEnd()}><Button kind="quiet" class="ui-help-skip" sfx="close" onClick={() => props.onClose()}>{t('skip')}</Button></Show>}>
      <Button shape="round" icon="x" class="ui-help-x" label={t('close')} sfx="close" onClick={() => props.onClose()} />
    </Show>
  );
  /** A topic's look in the list: raised where the list is alone, a plain row beside the reader, gold when it is read. */
  const look = (on: boolean, opened = false) => (!wide() ? 'ui-raised' : !on ? 'ui-help-flat' : opened ? 'ui-help-open' : 'ui-gold');

  return (
    <Show when={due()}>
      <Dialog label={props.title} full text="start" cross={false} veil={!!props.closable} onClose={() => props.onClose()} class={`ui-help ${props.contents ? '' : 'ui-help-alone'}`}>
        <div ref={inside} class="ui-help-in" tabIndex={-1} onKeyDown={onKey}>
          <Show when={listed()}>
            <div class="ui-help-list">
              <h2>{props.title}</h2>
              <Show when={!wide()}><Close /></Show>
              <Show when={groups.length > 1}>
                <div class="ui-help-halves"><Choice wide gold label={props.title} options={groups.map((g, k) => ({ id: String(k), name: (wide() && g.short) || g.label }))} value={String(tab())} onChange={(k) => pickTab(Number(k))} /></div>
              </Show>
              <nav class="ui-help-topics" aria-label={t('topics')}>
                <For each={groups[tab()].topics}>
                  {(tp, k) => {
                    const on = () => reading() && pos().g === tab() && pos().ti === k();
                    return (
                      <>
                        <button type="button" class={`ui-btn ui-help-topic ${look(on(), named(tp).length > 0)}`} aria-current={on() ? 'true' : undefined} onClick={() => open(tab(), k())}>
                          <Show when={tp.tier}><span class="ui-help-num" style={{ background: `var(--ui-tier-${tp.tier})` }}>{k() + 1}</span></Show>
                          <span class="ui-help-topic-text"><b>{tp.label}</b><Show when={tp.note}><small>{tp.note}</small></Show></span>
                          <Show when={!named(tp).length && tp.cards.length > 1}><small>{t('cards', { n: tp.cards.length })}</small></Show>
                          <Show when={!wide()}><Icon name="chevron-right" class="ui-i" /></Show>
                        </button>
                        <Show when={on() && wide()}>
                          <For each={named(tp)}>
                            {(c, j) => <button type="button" class={`ui-btn ui-help-topic ui-help-sub ${look(pos().ci === j())}`} aria-current={pos().ci === j() ? 'true' : undefined} onClick={() => open(tab(), k(), j())}>{c.title}</button>}
                          </For>
                        </Show>
                      </>
                    );
                  }}
                </For>
                <Show when={groups[tab()].more}><p class="ui-help-more">{groups[tab()].more}</p></Show>
              </nav>
            </div>
          </Show>
          <Show when={reading()}>
            <div
              class="ui-help-reader"
              onPointerDown={(e) => { down = [e.clientX, e.clientY]; }}
              onPointerUp={(e) => {
                // (a sideways swipe; a scroll of the words that drifts sideways is none)
                if (down) { const dx = e.clientX - down[0], dy = e.clientY - down[1]; if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) turn(dx < 0 ? 1 : -1); }
                down = null;
              }}
            >
              {/* (the reader measures the room; the page inside it is laid out by that) */}
              <div class="ui-help-page" classList={{ 'ui-help-plain': !card().scene }}>
                <div class="ui-help-head">
                  <Show when={props.contents && !wide()}>
                    <Button shape="round" icon="layout-grid" label={t('topics')} sfx="close" onClick={() => { setTab(pos().g); setView('contents'); focus(); }} />
                  </Show>
                  <div class="ui-help-titles">
                    <span class="ui-help-over"><Show when={card().tag}><b class="ui-help-tag">{card().tag}</b></Show>{over()}</span>
                    <h2>{card().title ?? topic().label}</h2>
                  </div>
                  <Close />
                </div>
                <Show when={card()} keyed>
                  {(c) => (
                    <>
                      <Show when={c.scene}><div class="ui-help-stage">{c.scene!(step)}</div></Show>
                      <div class="ui-help-text">
                        {c.body?.()}
                        <Show when={c.steps?.length}>
                          <ol class="ui-help-steps" aria-live="polite">
                            <For each={c.steps}>
                              {(s, k) => (
                                <li classList={{ on: k() === step(), done: k() < step(), todo: k() > step() }} aria-current={k() === step() ? 'step' : undefined} aria-hidden={k() > step() ? 'true' : undefined}>
                                  <span class="ui-help-step-n"><span class="ui-help-step-word">{t('step')} </span><b>{k() + 1}</b><span class="ui-help-step-word"> {t('ofN', { n: c.steps!.length })}</span></span>
                                  <p>{s}</p>
                                </li>
                              )}
                            </For>
                          </ol>
                        </Show>
                        <Show when={c.about}><div class="ui-help-about">{c.about!()}</div></Show>
                      </div>
                    </>
                  )}
                </Show>
                <div class="ui-help-nav">
                  <Show when={flat().length > 1 || stepsOf(card()) > 1}>
                    <Button class="ui-help-back" icon="chevron-left" label={t('back')} disabled={atStart()} onClick={() => turn(-1)}>{t('back')}</Button>
                    <div class="ui-help-mid">
                      <Show when={stepsOf(card()) > 1}>
                        <span class="ui-help-dots" data-many={stepsOf(card()) > 8 ? '2' : stepsOf(card()) > 4 ? '1' : undefined} aria-hidden="true"><For each={card().steps}>{(_, k) => <i classList={{ on: k() === step(), done: k() < step() }} />}</For></span>
                        <span class="ui-help-count" aria-hidden="true">{step() + 1} / {stepsOf(card())}</span>
                      </Show>
                      <Show when={!atEnd() && leavingFor()}>{(to) => <span class="ui-help-next-is">{t('nextIs', { label: to().label })}</span>}</Show>
                    </div>
                  </Show>
                  <Show when={!atEnd()} fallback={<Button ref={lead} kind="gold" class="ui-help-done" sfx="close" onClick={() => props.onClose()}>{props.doneLabel}</Button>}>
                    <Button ref={lead} kind="gold" class="ui-help-next" icon="chevron-right" onClick={() => turn(1)}>{t('next')}</Button>
                  </Show>
                </div>
              </div>
            </div>
          </Show>
        </div>
      </Dialog>
    </Show>
  );
}

// A tutorial shown one card at a time: bookmarks at the top jump to the start of each section (the basics, the
// controls, each feature), and below the card Back / Next with a dot for each card; on the last card, the button that
// closes it. ← → (or a swipe) turn the cards too. One section: no bookmarks; one card: no Back, Next or dots. With
// onClose, an × in the corner closes it from any card (the help, opened by the player; a first tutorial has none).
// All cards are laid out on top of each other and only the current one shows, so the dialog keeps the height of the
// tallest card and does not jump as the cards turn. A card's body gets `active`: whether it is the one shown, so a
// scene plays only there. A card may have `steps`: Next then goes through them before it turns the card (Back the
// other way), and the body gets the step it is on.
import { createEffect, createSignal, For, type JSX, onCleanup, onMount, Show } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';

const { t } = createI18n({
  en: { back: 'Back', next: 'Next', card: 'Card {n} of {m}', sections: 'Topics', close: 'Close' },
  de: { back: 'Zurück', next: 'Weiter', card: 'Karte {n} von {m}', sections: 'Themen', close: 'Schließen' },
});

/** A card: the section it belongs to (its bookmark's label), what it shows and how many steps it has (1 unless given). */
export type Slide = { section: string; steps?: number; body: (active: () => boolean, step: () => number) => JSX.Element };

/** start: the card shown first (the first unless given). */
export function Carousel(props: { slides: Slide[]; doneLabel: string; onDone: () => void; onClose?: () => void; start?: number }) {
  const [i, setI] = createSignal(Math.min(Math.max(0, props.start ?? 0), props.slides.length - 1));
  const [dir, setDir] = createSignal(0); // the way the last turn went: the card slides in from that side
  const [sub, setSub] = createSignal(0); // the step of the card shown
  const n = () => props.slides.length;
  const stepsOf = (k: number) => Math.max(1, props.slides[k]?.steps ?? 1);
  const sections = () => props.slides.reduce<{ label: string; first: number }[]>((out, s, k) => {
    if (!out.length || out[out.length - 1].label !== s.section) out.push({ label: s.section, first: k });
    return out;
  }, []);
  let primary!: HTMLButtonElement;
  /** To card k, at its first step (or `at`). */
  const go = (k: number, at = 0) => {
    if (k < 0 || k >= n() || k === i()) return;
    setDir(k > i() ? 1 : -1); setSub(Math.min(at, stepsOf(k) - 1)); setI(k);
    queueMicrotask(() => primary?.focus());
  };
  /** A step on (1) or back (-1): within the card, then to the next card's first step or the one before's last. */
  const turn = (d: 1 | -1) => {
    const at = sub() + d;
    if (at >= 0 && at < stepsOf(i())) setSub(at);
    else if (d > 0) go(i() + 1);
    else go(i() - 1, stepsOf(i() - 1) - 1);
  };
  const atStart = () => i() === 0 && sub() === 0;
  const atEnd = () => i() === n() - 1 && sub() === stepsOf(i()) - 1;
  onMount(() => queueMicrotask(() => primary?.focus()));
  // bookmarks on one line that scrolls (a short screen): the current one is brought into view as the cards turn
  let marks: HTMLElement | undefined;
  // which ends have more beyond them (data-more="start end"), for a style to fade just those
  const ends = () => {
    if (!marks) return;
    const more = [marks.scrollLeft > 1 ? 'start' : '', marks.scrollLeft + marks.clientWidth < marks.scrollWidth - 1 ? 'end' : ''].filter(Boolean).join(' ');
    if (marks.dataset.more !== more) marks.dataset.more = more;
  };
  onMount(() => {
    if (!marks) return;
    ends();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(ends); ro.observe(marks);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => {
    i();
    queueMicrotask(() => {
      const on = marks?.querySelector<HTMLElement>('[aria-current="true"]');
      if (!marks || !on || marks.scrollWidth <= marks.clientWidth) return;
      const left = on.offsetLeft - (marks.clientWidth - on.offsetWidth) / 2;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      marks.scrollTo({ left: Math.max(0, left), behavior: still ? 'auto' : 'smooth' });
    });
  });
  let downX: number | null = null;

  return (
    <div
      class="carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); turn(e.key === 'ArrowRight' ? 1 : -1); }
        else if (e.key === 'Escape' && props.onClose) { e.preventDefault(); e.stopPropagation(); props.onClose(); }
      }}
    >
      <Show when={props.onClose}>
        {(close) => <button type="button" class="carousel-close" aria-label={t('close')} title={t('close')} onClick={() => close()()}><Icon name="x" /></button>}
      </Show>
      <Show when={sections().length > 1}>
        <nav class="carousel-marks" ref={marks} aria-label={t('sections')} onScroll={ends}>
          <For each={sections()}>
            {(s, k) => {
              const last = () => (sections()[k() + 1]?.first ?? n()) - 1;
              return (
                <button type="button" aria-current={i() >= s.first && i() <= last() ? 'true' : undefined} onClick={() => go(s.first)}>{s.label}</button>
              );
            }}
          </For>
        </nav>
      </Show>
      <div
        class="carousel-card"
        onPointerDown={(e) => { downX = e.clientX; }}
        onPointerUp={(e) => { if (downX != null && Math.abs(e.clientX - downX) > 40) turn(e.clientX < downX ? 1 : -1); downX = null; }}
      >
        <For each={props.slides}>
          {(s, k) => {
            const active = () => k() === i();
            return (
              <div
                class="carousel-slide"
                classList={{ active: active(), 'from-right': active() && dir() > 0, 'from-left': active() && dir() < 0 }}
                role="group"
                aria-roledescription="slide"
                aria-label={t('card', { n: k() + 1, m: n() })}
                aria-hidden={active() ? undefined : 'true'}
                inert={!active()}
              >
                {s.body(active, () => (active() ? sub() : 0))}
              </div>
            );
          }}
        </For>
      </div>
      <div class="carousel-nav">
        <Show when={n() > 1 || stepsOf(0) > 1}>
          <button type="button" class="carousel-back icon-only" aria-label={t('back')} title={t('back')} disabled={atStart()} onClick={() => turn(-1)}><Icon name="chevron-left" /></button>
          <div class="carousel-dots" aria-hidden="true">
            <For each={props.slides}>{(_, k) => <span classList={{ on: k() === i() }} onClick={() => go(k())} />}</For>
          </div>
        </Show>
        <Show when={!atEnd()} fallback={<button ref={primary} type="button" class="primary" onClick={() => props.onDone()}>{props.doneLabel}</button>}>
          <button ref={primary} type="button" class="primary icon-only" aria-label={t('next')} title={t('next')} onClick={() => turn(1)}><Icon name="chevron-right" /></button>
        </Show>
      </div>
    </div>
  );
}

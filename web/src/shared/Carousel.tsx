// A tutorial shown one card at a time: bookmarks at the top jump to the start of each section (the basics, the
// controls, each feature), and below the card Back / Next with a dot for each card; on the last card, the button that
// closes it. ← → (or a swipe) turn the cards too. One section: no bookmarks; one card: no Back, Next or dots.
import { createSignal, For, type JSX, onMount, Show } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';

const { t } = createI18n({
  en: { back: 'Back', next: 'Next', card: 'Card {n} of {m}', sections: 'Topics' },
  de: { back: 'Zurück', next: 'Weiter', card: 'Karte {n} von {m}', sections: 'Themen' },
});

/** A card: the section it belongs to (its bookmark's label) and what it shows. */
export type Slide = { section: string; body: () => JSX.Element };

export function Carousel(props: { slides: Slide[]; doneLabel: string; onDone: () => void }) {
  const [i, setI] = createSignal(0);
  const [dir, setDir] = createSignal(0); // the way the last turn went: the card slides in from that side
  const n = () => props.slides.length;
  const sections = () => props.slides.reduce<{ label: string; first: number }[]>((out, s, k) => {
    if (!out.length || out[out.length - 1].label !== s.section) out.push({ label: s.section, first: k });
    return out;
  }, []);
  let primary!: HTMLButtonElement;
  const go = (k: number) => {
    if (k < 0 || k >= n() || k === i()) return;
    setDir(k > i() ? 1 : -1); setI(k);
    queueMicrotask(() => primary?.focus());
  };
  onMount(() => queueMicrotask(() => primary?.focus()));
  let downX: number | null = null;

  return (
    <div
      class="carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(i() + (e.key === 'ArrowRight' ? 1 : -1)); }
      }}
    >
      <Show when={sections().length > 1}>
        <nav class="carousel-marks" aria-label={t('sections')}>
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
        role="group"
        aria-roledescription="slide"
        aria-label={t('card', { n: i() + 1, m: n() })}
        onPointerDown={(e) => { downX = e.clientX; }}
        onPointerUp={(e) => { if (downX != null && Math.abs(e.clientX - downX) > 40) go(i() + (e.clientX < downX ? 1 : -1)); downX = null; }}
      >
        <Show when={props.slides[i()]} keyed>
          {(s) => <div class="carousel-slide" classList={{ 'from-right': dir() > 0, 'from-left': dir() < 0 }}>{s.body()}</div>}
        </Show>
      </div>
      <div class="carousel-nav">
        <Show when={n() > 1}>
          <button type="button" class="carousel-back" disabled={i() === 0} onClick={() => go(i() - 1)}><Icon name="chevron-left" /><span>{t('back')}</span></button>
          <div class="carousel-dots" aria-hidden="true">
            <For each={props.slides}>{(_, k) => <span classList={{ on: k() === i() }} onClick={() => go(k())} />}</For>
          </div>
        </Show>
        <Show when={i() < n() - 1} fallback={<button ref={primary} type="button" class="primary" onClick={() => props.onDone()}>{props.doneLabel}</button>}>
          <button ref={primary} type="button" class="primary" onClick={() => go(i() + 1)}><span>{t('next')}</span><Icon name="chevron-right" /></button>
        </Show>
      </div>
    </div>
  );
}

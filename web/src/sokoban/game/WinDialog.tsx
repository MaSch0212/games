import { useNavigate } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { useBack, type BackTo } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { starLimits } from '../core/engine.js';
import { t } from '../i18n';
import { Stars, TipMark } from '../Stars';
import { canRate } from '../state/ratings';
import type { Outfit } from '../state/outfit';
import type { LevelDef } from '../state/types';
import { RateLevel } from './RateLevel';
import { reducedMotion } from './renderer.js';

export type Win = {
  moves: number; par: number; stars: number; flawless: boolean; hadBadge: boolean;
  /** optimal: this win took the best possible number of moves, without undo; hadOptimal: an earlier one did */
  optimal: boolean; hadOptimal: boolean;
  assisted: boolean; newBest: boolean; last: boolean; nextLabel: string;
  /** an outfit this win put into the wardrobe (a holiday's) */
  outfit?: Outfit | null;
};

/**
 * rate false: no rating (the player's own level). back: where the game page's back link leads (the overview tab).
 * onResults: a button to how other players solved it (daily challenges).
 */
export function WinDialog(props: { win: Win; level: LevelDef; rate?: boolean; back: BackTo; onAgain: () => void; onNext: () => void; onResults?: () => void }) {
  const w = props.win;
  // the same way back as the page's back link: to the page the level was opened from, else to its tab of the overview
  const back = useBack(() => props.back), navigate = useNavigate();
  const goBack = (e: MouseEvent) => { back.onClick(e); if (!e.defaultPrevented) navigate(back.to().href); };
  const lim = starLimits(w.par);
  const [count, setCount] = createSignal(reducedMotion || w.moves <= 1 ? w.moves : 0);
  let again!: HTMLButtonElement, next: HTMLButtonElement | undefined;
  let frame = 0;
  onMount(() => {
    queueMicrotask(() => (next ?? again).focus());
    if (count() === w.moves) return;
    const t0 = performance.now(); // count up from 0 so the result feels earned
    const tick = () => {
      const p = Math.max(0, Math.min(1, (performance.now() - t0) / 700));
      setCount(Math.round(w.moves * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    tick();
  });
  onCleanup(() => cancelAnimationFrame(frame));
  const text = w.assisted ? t('win.textTip')
    : w.optimal ? t('win.textBoth')
    : w.flawless ? t('win.textFlawless')
    : w.par > 0 && w.moves <= w.par && !w.hadOptimal ? t('win.textOptimal')
    : w.stars === 3 && !w.hadBadge ? t('win.textBadge')
    : w.stars === 3 && !w.hadOptimal ? t('win.textOptimalHint', { n: w.par })
    : w.stars < 3 ? t('win.textStars', { n: lim.three }) : '';
  return (
    <div id="win" class="overlay">
      <div id="win-dialog" class="dialog win-dialog" data-stars={w.stars}>
        <h2 class="win-title" id="win-title">{t(w.optimal ? 'win.optimal' : w.flawless ? 'win.flawless' : 'win.' + w.stars)}</h2>
        <div class="win-rating">
          <div id="win-stars" class="stars big"><Stars n={w.stars} assisted={w.assisted} /></div>
          <Show when={w.flawless}><div class="win-badge"><Icon name="badge-check" class="badge" label={t('flawless')} /></div></Show>
          <Show when={w.optimal}>
            <div class="win-badge optimal" classList={{ stacked: w.flawless }}><Icon name="badge-star" class="badge optimal" label={t('optimal')} /></div>
          </Show>
        </div>
        <Show when={w.assisted}><div class="win-tip"><TipMark /> {t('assisted')}</div></Show>
        <div class="win-stats">
          <div class="stat"><b>{count()}</b><span>{t('moves')}</span></div>
          <div class="stat"><b>{w.par}</b><span>{t('bestPossible')}</span></div>
          <div class="stat" classList={{ ok: w.stars === 3 && !w.assisted }}><b>≤ {lim.three}</b><span>{t('for3')}</span></div>
        </div>
        <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
        <p id="win-text">{text}</p>
        <Show when={w.outfit}>{(o) => <p class="win-outfit"><Icon name="sparkles" /> <span>{t('outfitNew', { name: t('outfit.' + o()) })}</span></p>}</Show>
        <Show when={props.rate !== false && canRate(props.level.id)}><RateLevel level={props.level} /></Show>
        <div class="row">
          <button type="button" class="win-back" aria-label={back.to().label} title={back.to().label} onClick={goBack}><Icon name="arrow-left" /> <span>{back.to().label}</span></button>
          <Show when={props.onResults}>{(show) => <button type="button" onClick={() => show()()}><Icon name="podium" /> {t('results')}</button>}</Show>
          <button ref={again} type="button" onClick={() => props.onAgain()}>{t('replay')}</button>
          <Show when={!w.last}><button ref={next} type="button" class="primary" onClick={() => props.onNext()}>{w.nextLabel}</button></Show>
        </div>
      </div>
    </div>
  );
}

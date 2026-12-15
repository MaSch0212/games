// The wardrobe in the settings: what the Sokoban player wears. "Holiday outfit" (the default) dresses it up on the
// holidays; an outfit from the wardrobe is worn every day. Outfits not won yet are shown as shadows.
import { createEffect, For, onCleanup } from 'solid-js';
import { holiday } from '../shared/holiday';
import { onThemeChange } from '../shared/theme';
import { deco, drawPlayer, outfit as worn, pixelRatio, setDeco, use } from './game/paint.js';
import { t } from './i18n';
import { OUTFIT_OF, OUTFITS, outfitChoice, setOutfitChoice, wardrobe, type Outfit, type OutfitChoice } from './state/outfit';

const HOLIDAY_OF = Object.fromEntries(Object.entries(OUTFIT_OF).map(([h, o]) => [o, h])) as Record<Outfit, string>;
const SIZE = 56;

/** The player wearing `outfit` (null: nothing), drawn on a small canvas. `shadow`: a dark shape only. */
function Preview(props: { outfit: Outfit | null; shadow?: boolean }) {
  let canvas!: HTMLCanvasElement;
  const paint = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = pixelRatio();
    canvas.width = canvas.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const was = [deco(), worn()] as const;
    use(ctx);
    setDeco(null, props.outfit);
    drawPlayer(SIZE / 2, SIZE * 0.66, SIZE * 0.74, 1, { lookY: 0.3 });
    setDeco(was[0], was[1]);
    if (props.shadow) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = 'rgba(120, 130, 150, 0.5)';
      ctx.fillRect(0, 0, SIZE, SIZE);
    }
  };
  createEffect(paint);
  onCleanup(onThemeChange(paint));
  return <canvas ref={canvas} class="outfit-pic" style={{ width: `${SIZE}px`, height: `${SIZE}px` }} aria-hidden="true" />;
}

export function Wardrobe() {
  const pick = (c: OutfitChoice) => setOutfitChoice(c);
  const autoShows = () => { const h = holiday(); return h ? OUTFIT_OF[h] : null; };
  return (
    <div class="wardrobe" role="radiogroup" aria-label={t('wardrobe')}>
      <button type="button" role="radio" aria-checked={outfitChoice() === 'auto' ? 'true' : 'false'} onClick={() => pick('auto')}>
        <Preview outfit={autoShows()} /><span>{t('outfitAuto')}</span>
      </button>
      <button type="button" role="radio" aria-checked={outfitChoice() === 'none' ? 'true' : 'false'} onClick={() => pick('none')}>
        <Preview outfit={null} /><span>{t('outfitNone')}</span>
      </button>
      <For each={OUTFITS}>
        {(o) => {
          const owned = () => wardrobe.has(o);
          const label = () => (owned() ? t('outfit.' + o) : t('outfitLocked', { holiday: t('holiday.' + HOLIDAY_OF[o]) }));
          return (
            <button type="button" role="radio" aria-checked={outfitChoice() === o ? 'true' : 'false'} disabled={!owned()}
              title={label()} aria-label={label()} onClick={() => pick(o)}>
              <Preview outfit={o} shadow={!owned()} /><span>{owned() ? t('outfit.' + o) : '?'}</span>
            </button>
          );
        }}
      </For>
    </div>
  );
}

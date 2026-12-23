// The wardrobe in the settings: what Pim wears. "On holidays" (the default) dresses him up on the holidays; an outfit
// from the wardrobe is worn every day. Of those not won yet only the holiday they come with is told.
import { For, Show } from 'solid-js';
import { holiday } from '../shared/holiday';
import { Icon } from '../shared/Icon';
import { Pim } from '../shared/ui/Pim';
import { pickByKey } from '../settings/parts';
import { t } from './i18n';
import { OUTFIT_OF, OUTFITS, outfitChoice, setOutfitChoice, wardrobe, type Outfit, type OutfitChoice } from './state/outfit';

const HOLIDAY_OF = Object.fromEntries(Object.entries(OUTFIT_OF).map(([h, o]) => [o, h])) as Record<Outfit, string>;

/** Where a long name is parted when it needs two lines (the names of the holidays stand in titles too, without this). */
const PARTED: Record<string, string> = { Weihnachten: 'Weih\u00ADnach\u00ADten', Valentinstag: 'Valentins\u00ADtag' };

/** What is chosen; an outfit that is not there any more (signed out on a new device) counts as the default, as Pim wears it. */
const chosen = (): OutfitChoice => { const c = outfitChoice(); return c === 'auto' || c === 'none' || wardrobe.has(c) ? c : 'auto'; };

function One(props: { id: OutfitChoice; name: string; outfit: Outfit | null }) {
  const on = () => chosen() === props.id;
  return (
    <button type="button" role="radio" class="set-pick" aria-checked={on() ? 'true' : 'false'} tabIndex={on() ? 0 : -1} onClick={() => setOutfitChoice(props.id)}>
      <Pim size={66} outfit={props.outfit} />
      <span>{props.name}</span>
      <Show when={on()}><span class="set-picked"><Icon name="check" class="ui-i" /></span></Show>
    </button>
  );
}

export function Wardrobe() {
  const today = () => { const h = holiday(); return h ? OUTFIT_OF[h] : null; };
  return (
    <div class="set-wardrobe" role="radiogroup" aria-label={t('wardrobe')} onKeyDown={pickByKey}>
      <One id="auto" name={t('outfitAuto')} outfit={today()} />
      <One id="none" name={t('outfitNone')} outfit={null} />
      <For each={wardrobe.owned()}>{(o) => <One id={o} name={t('outfit.' + o)} outfit={o} />}</For>
      <For each={OUTFITS.filter((o) => !wardrobe.has(o))}>
        {(o) => {
          const name = t('holiday.' + HOLIDAY_OF[o]);
          return (
            <button type="button" role="radio" class="set-pick" aria-checked="false" disabled aria-label={t('outfitLocked', { holiday: name })}>
              <span class="set-locked" aria-hidden="true"><b>?</b></span><span>{PARTED[name] ?? name}</span>
            </button>
          );
        }}
      </For>
    </div>
  );
}

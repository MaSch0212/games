// Pim and what he wears: he stands there in what is picked and hops when it changes.
import { createEffect, createSignal, For, on, Show } from 'solid-js';
import { t as crates } from '../crates/i18n';
import { OUTFIT_OF, OUTFITS, outfitChoice, wardrobe } from '../crates/state/outfit';
import { Wardrobe } from '../crates/Wardrobe';
import { holiday, holidayDays, now, type HolidayId } from '../shared/holiday';
import { dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { Card } from '../shared/ui/Card';
import { Pim } from '../shared/ui/Pim';
import { Part, Sides } from './parts';
import { lang, t } from './strings';

/** The last day of a holiday that is on (New Year began the year before). */
function lastDay(h: HolidayId, day: Date): Date {
  const end = holidayDays(h, day.getFullYear() - 1)[1];
  return new Date(day.getFullYear(), day.getMonth(), day.getDate()) <= end ? end : holidayDays(h, day.getFullYear())[1];
}

function HolidayLine(props: { on: HolidayId }) {
  const until = () => {
    const end = lastDay(props.on, now());
    return end.toDateString() === now().toDateString() ? t('todayOnly') : t('until', { day: end.toLocaleDateString(dateLang(lang), { day: 'numeric', month: 'long' }) });
  };
  return (
    <Card class="set-card set-holiday">
      <Icon name={props.on === 'christmas' ? 'snowflake' : 'party-popper'} class="ui-i" />
      <div><strong>{t('holidayOn', { holiday: crates(`holiday.${props.on}`) })}</strong><p>{until()} {t(wardrobe.has(OUTFIT_OF[props.on]) ? 'outfitYours' : 'outfitWin')}</p></div>
    </Card>
  );
}

export function PimTab() {
  const [hops, setHops] = createSignal(0);
  createEffect(on(outfitChoice, () => setHops((n) => n + 1), { defer: true }));
  const plain = (name: string) => name.replace(/\u00AD/g, '');
  const wears = () => { const o = wardrobe.worn(); return t('pimWears', { what: plain(crates(o ? `outfit.${o}` : 'outfitNone')) }); };
  return (
    <Sides
      left={<>
        <Card class="set-card set-lit set-pim">
          {/* made anew for every hop, so it starts from the ground */}
          <div class="set-pim-figure" on:animationend={() => setHops(0)}>
            <For each={[hops()]}>{(n) => <Pim size={layout() === 'phone-side' ? 140 : 164} mood={n ? 'happy' : 'idle'} motion={n ? 'hop' : 'bob'} label={wears()} />}</For>
          </div>
          <div><h2>{t('thisIsPim')}</h2><p>{t('pimText')}</p></div>
        </Card>
        <Show when={layout() !== 'phone' && holiday()}>{(h) => <HolidayLine on={h()} />}</Show>
      </>}
      right={
        <Part icon="shirt" title={crates('wardrobe')} end={<span class="set-count">{t('wardrobeCount', { n: wardrobe.owned().length, all: OUTFITS.length })}</span>}>
          <Wardrobe />
          <p>{t('wardrobeText')}</p>
        </Part>
      }
    />
  );
}

// "Your year" (27 December to 7 January): a card on Levels, and its numbers in a dialog (state/year.ts).
import { createSignal, For, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { SeasonCard } from '../../shared/hub/SeasonCard';
import { dateLang } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { Dialog } from '../../shared/ui/Dialog';
import { lang, t } from '../i18n';
import { bestDay, reviewYear, years } from '../state/year';
import './year-review.css';

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(dateLang(lang), { day: 'numeric', month: 'long' });

export function YearReview() {
  const year = () => reviewYear(now());
  const log = () => (year() != null ? years.of(year()!) : null);
  const [open, setOpen] = createSignal(false);
  const title = () => t('yearTitle', { year: year() });
  return (
    <Show when={log()}>
      {(l) => {
        const numbers = () => [[l().wins, 'yearWins'], [l().levels.length, 'yearLevels'], [l().moves, 'yearMoves'], [l().threeStars, 'yearThree'], [l().flawless, 'yearFlawless']] as const;
        return (
          <>
            <SeasonCard icon={<Icon name="party-popper" class="ui-i" />} title={title()} popup sfx="open" onClick={() => setOpen(true)}
              text={`${l().wins.toLocaleString(lang)} ${t('yearWins')} · ${l().levels.length.toLocaleString(lang)} ${t('yearLevels')}`} />
            <Show when={open()}>
              <Dialog label={title()} title={title()} onClose={() => setOpen(false)}>
                <dl class="ui-year"><For each={numbers()}>{([n, name]) => <div><dt>{t(name)}</dt><dd>{n.toLocaleString(lang)}</dd></div>}</For></dl>
                <Show when={bestDay(l())}>{(b) => <p>{t('yearBestDay', { date: day(b()[0]), n: b()[1] })}</p>}</Show>
                <Show when={!l().since.endsWith('-01-01')}><p class="ui-year-since">{t('yearSince', { date: day(l().since) })}</p></Show>
              </Dialog>
            </Show>
          </>
        );
      }}
    </Show>
  );
}

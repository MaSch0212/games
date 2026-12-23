// Which week of daily challenges is shown: the week before and after at the sides, all of them behind the button in the
// middle. Each says how many of its days are solved.
import { createSignal, Show } from 'solid-js';
import { formatDateRange } from '../../crates/dates';
import { addDays } from '../../crates/core/dates.js';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Menu, MenuItem, MenuList } from '../ui/Menu';
import { t } from './daily-strings';
import './week-picker.css';

/** `solved`: days solved; `onTime`: those solved on their day */
export type WeekChoice = { monday: string; solved: number; onTime: number };

/** "21 – 27 Dec", with the year when it is not `year`; `long`: "21 – 27 December 2026". */
export const weekName = (monday: string, year: string, long = false) => {
  const sunday = addDays(monday, 6), same = monday.startsWith(year) && sunday.startsWith(year);
  return formatDateRange(monday, sunday, { day: 'numeric', month: long ? 'long' : 'short', ...(same && !long ? {} : { year: 'numeric' }) });
};

/** `weeks`: newest first; `year`: the current one. */
export function WeekPicker(props: { weeks: WeekChoice[]; value: string; year: string; onPick: (monday: string) => void }) {
  const [open, setOpen] = createSignal<HTMLElement | null>(null);
  let middle!: HTMLElement;
  const at = () => props.weeks.findIndex((w) => w.monday === props.value);
  const now = () => props.weeks[at()];
  const long = () => layout() !== 'phone' && layout() !== 'phone-side';
  const prize = (w: WeekChoice | undefined) => (w?.solved === 7 ? (w.onTime === 7 ? { icon: 'crown', text: t('perfect') } : { icon: 'trophy', text: t('complete') }) : null);
  const step = (by: number) => props.onPick(props.weeks[at() + by].monday);
  return (
    <div class="ui-weeks" role="group" aria-label={t('pick')}>
      <Button shape="round" icon="chevron-left" label={t('older')} disabled={at() >= props.weeks.length - 1} onClick={() => step(1)} />
      <Button class="ui-weeks-now" ref={(el) => (middle = el)} popup="menu" expanded={!!open()} sfx="open" onClick={() => setOpen(open() ? null : middle)}>
        <span class="ui-weeks-name">{now() && `${weekName(now().monday, props.year, long())} · ${t('of7', { n: now().solved })}`}</span>
        <Show when={prize(now())}>{(p) => <Icon name={p().icon} class="ui-i ui-weeks-prize" label={p().text} />}</Show>
        <Icon name="chevron-down" class="ui-i" />
      </Button>
      <Button shape="round" icon="chevron-right" label={t('newer')} disabled={at() <= 0} onClick={() => step(-1)} />
      <Show when={open()}>
        {(anchor) => (
          <Menu anchor={anchor()} label={t('pick')} class="ui-weeks-menu" width={300} onClose={() => setOpen(null)}>
            <MenuList each={props.weeks}>
              {(w, place) => (
                <MenuItem checked={w().monday === props.value} place={place()} hint={t('of7', { n: w().solved })} onClick={() => props.onPick(w().monday)}>
                  <span>{weekName(w().monday, props.year)}<Show when={prize(w())}>{(p) => <> <Icon name={p().icon} class="ui-i ui-weeks-prize" label={p().text} /></>}</Show></span>
                </MenuItem>
              )}
            </MenuList>
          </Menu>
        )}
      </Show>
    </div>
  );
}

// The power meter of a level that has one. Its button: a ring that fills with what falls, violet with the number of
// power-ups once there is one, "Put back" while one is loaded. Among the tools, or on the floor of the board on a desktop.
import { Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { Tool } from '../../shared/play/PlayFrame';
import { Menu, MenuItem } from '../../shared/ui/Menu';
import { MAX_CHARGES, METER, POWERS } from '../core/engine.js';
import { t } from '../i18n';
import './power.css';

const ICONS: Record<string, string> = { blast: 'zap', fire: 'flame', wild: 'palette' };

type PowerProps = { charges: number; meter: number; armed: string | null; open: boolean; disabled: boolean; floor?: boolean; ref: (el: HTMLButtonElement) => void; onPress: () => void };

export function PowerButton(props: PowerProps) {
  const some = () => props.charges > 0, full = () => props.charges >= MAX_CHARGES;
  const Ring = () => <span class="bubbles-ring" style={{ '--full': full() ? 1 : props.meter / METER }}><span><Icon name={(props.armed && ICONS[props.armed]) || 'wand-sparkles'} class="ui-i" /></span></span>;
  const name = () => t(props.armed ? 'powerCancel' : 'power');
  const title = () => (props.armed ? undefined : some() ? t('powerTitle', { n: METER }) : t('powerEmpty', { n: METER - props.meter }));
  const count = () => (some() && !props.armed ? props.charges : undefined);
  const sfx = () => (props.armed ? 'none' : 'open');
  return (
    <Show when={props.floor} fallback={
      <Tool picture={<Ring />} name={name()} label={title() && `${name()}: ${title()}`} count={count()} kind={some() || props.armed ? 'violet' : 'raised'} popup={some() && !props.armed ? 'menu' : undefined} expanded={some() && !props.armed ? props.open : undefined}
        disabled={props.disabled} sfx={sfx()} ref={props.ref} onClick={() => props.onPress()} />
    }>
      <button type="button" ref={props.ref} class={`ui-btn ${some() || props.armed ? 'ui-violet' : 'ui-raised'} bubbles-floor-power`} aria-label={[name(), title()].filter(Boolean).join(': ')} title={title()}
        aria-haspopup={some() && !props.armed ? 'menu' : undefined} aria-expanded={some() && !props.armed ? props.open : undefined} disabled={props.disabled} data-sfx={sfx()} onClick={() => props.onPress()}>
        <Ring /><Show when={count()}><span class="ui-tool-count" aria-hidden="true">{count()}</span></Show><span class="bubbles-floor-name" aria-hidden="true">{name()}</span>
      </button>
    </Show>
  );
}

/** The three to pick from, over the button. */
export const PowerPicker = (props: { anchor: HTMLElement; charges: number; meter: number; onPick: (kind: string) => void; onClose: () => void }) => (
  <Menu anchor={props.anchor} label={t('power')} class="bubbles-pick" width={210} veil={false} onClose={props.onClose}>
    {POWERS.map((k: string, n: number) => <MenuItem icon={ICONS[k]} hint={String(n + 1)} sfx="none" onClick={() => props.onPick(k)}>{t(`power.${k}`)}</MenuItem>)}
    <p>{props.charges >= MAX_CHARGES ? t('powerFull') : t('powerNext', { n: METER - props.meter })}</p>
  </Menu>
);

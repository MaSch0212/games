// More, in an editor: what is needed only now and then (share, generate, clear, how it works), and below a line the
// app's own. A drawer on a phone, a menu at the button on larger screens.
import { For, Show, type JSX } from 'solid-js';
import type { BackTo } from '../BackLink';
import { playLayout } from '../layout';
import type { LevelPage } from '../page';
import { BackButton } from '../page/BackButton';
import { Slot } from '../slot';
import { Button } from '../ui/Button';
import { Menu, MenuItem } from '../ui/Menu';
import { EditDrawer } from './EditDrawer';
import { t } from './strings';
import './edit-menu.css';

export type EditAction = { icon: string; name: string; disabled?: boolean; sfx?: string; onClick: () => void };

const APP: { page: LevelPage; icon: string }[] = [{ page: 'settings', icon: 'settings' }, { page: 'achievements', icon: 'medal' }, { page: 'leaderboard', icon: 'podium' }];

/** `extra`: a setting of the level (Bubbles' power meter), where no panel shows it; `note`: below the name ("Not saved yet"). */
export function EditMenu(props: { anchor: HTMLElement; back: BackTo; name: string; note?: string; actions: EditAction[]; extra?: JSX.Element; onApp: (page: LevelPage) => void; onClose: () => void }) {
  const App = () => (
    <div class="ui-edit-app"><For each={APP}>{(a) => <Button shape="tile" icon={a.icon} label={t(a.page)} sfx="open" onClick={() => { props.onClose(); props.onApp(a.page); }} />}</For></div>
  );
  const phone = () => playLayout() === 'phone' || playLayout() === 'phone-side';
  return (
    <Show when={phone()} fallback={
      <Menu role="dialog" anchor={props.anchor} label={t('more')} width={250} veil={false} class="ui-edit-menu" onClose={props.onClose}>
        <For each={props.actions}>{(a) => <MenuItem icon={a.icon} disabled={a.disabled} sfx={a.sfx} onClick={() => a.onClick()}>{a.name}</MenuItem>}</For>
        <Slot class="ui-edit-extra">{props.extra}</Slot>
        <App />
      </Menu>
    }>
      <EditDrawer title={t('more')} wide={382} opener={props.anchor} onClose={props.onClose} head={
        <div class="ui-edit-menu-head"><BackButton {...props.back} named /><div><strong>{props.name}</strong><Show when={props.note}><small>{props.note}</small></Show></div></div>
      }>
        <div class="ui-edit-menu-in">
          <Slot class="ui-edit-extra">{props.extra}</Slot>
          <div class="ui-edit-actions" data-n={props.actions.length}>
            <For each={props.actions}>{(a) => <Button shape="tile" icon={a.icon} disabled={a.disabled} sfx={a.sfx} onClick={() => { props.onClose(); a.onClick(); }}>{a.name}</Button>}</For>
          </div>
          <Show when={playLayout() === 'phone'}><Button class="ui-edit-keep" kind="gold" icon="hammer" sfx="close" onClick={() => props.onClose()}>{t('keep')}</Button></Show>
          <App />
        </div>
      </EditDrawer>
    </Show>
  );
}

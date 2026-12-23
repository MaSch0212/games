// What a phone's editor opens over the board: a drawer with a title and a cross.
import { Show, type JSX } from 'solid-js';
import { playLayout } from '../layout';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { t } from './strings';
import './edit-drawer.css';

/** `head`: in place of the title when it is upright; `wide`: px on its side. */
export const EditDrawer = (props: { title: string; head?: JSX.Element; wide?: number; opener?: HTMLElement; onClose: () => void; children: JSX.Element }) => (
  <Drawer label={props.title} class="ui-edit-drawer" opener={props.opener} onClose={props.onClose}>
    <div class="ui-edit-drawer-in" style={{ '--wide': `${props.wide ?? 430}px` }}>
      <Show when={props.head && playLayout() !== 'phone-side'} fallback={
        <div class="ui-edit-drawer-head"><h2>{props.title}</h2><Button shape="round" icon="x" label={t('close')} sfx="close" onClick={() => props.onClose()} /></div>
      }>{props.head}</Show>
      {props.children}
    </div>
  </Drawer>
);

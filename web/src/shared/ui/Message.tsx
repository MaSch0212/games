// Something a page has to tell or to ask, as a card at its top that can be put away: how signing in went, a new version.
import { Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { Button } from './Button';
import { Card } from './Card';
import './message.css';

/** `cross`: what closing it means, in words (without it what is in it brings its own). `status`: news, read out by itself; the others are questions. */
export function Message(props: { title: string; text: string; icon: string; look?: 'ok' | 'bad' | 'quiet'; status?: boolean; cross?: string; onClose?: () => void; children?: JSX.Element }) {
  return (
    <div class="ui-msg-room" role={props.status ? 'status' : undefined}>
      <Card class={`ui-msg ${props.look ? `ui-msg-${props.look}` : ''}`.trim()} label={props.title}>
        <div class="ui-msg-about">
          <span class="ui-msg-icon"><Icon name={props.icon} class="ui-i" /></span>
          <div><h2>{props.title}</h2><p>{props.text}</p></div>
        </div>
        {props.children}
        <Show when={props.cross}><Button class="ui-msg-close" shape="round" kind="quiet" icon="x" label={props.cross} sfx="close" onClick={() => props.onClose?.()} /></Show>
      </Card>
    </div>
  );
}

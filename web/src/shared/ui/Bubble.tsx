// A message at the button it belongs to, over the board and without moving it: a tip, "you are stuck", why something
// does not work. It can be closed and comes back with its button. Whoever shows it places it (position: absolute).
import { For, Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { Button } from './Button';
import './bubble.css';

const { t } = createI18n({ en: { close: 'Close message' }, de: { close: 'Meldung schließen' } });

/** Without `onClose` it goes by itself (`good`: news, no more than a few words). `point`: the side its tip points to, `at`: how far along that side in px (missing: no tip). */
export const Bubble = (props: {
  icon?: string; kind?: 'tip' | 'bad' | 'help' | 'good' | 'plain'; children: JSX.Element;
  /** at most two things to do, the likelier one last and gold */
  actions?: { name: string; icon?: string; kind?: 'gold'; sfx?: string; onClick: () => void }[];
  onClose?: () => void;
  /** the icon stands in the text's first line, and the text runs on below it (a longer text in a narrow bubble) */
  flow?: boolean;
  point?: 'down' | 'up' | 'left' | 'right'; at?: number;
  live?: 'polite' | 'assertive';
  class?: string; style?: JSX.CSSProperties;
}) => {
  const Sign = () => <Show when={props.icon}>{(n) => <Icon name={n()} class="ui-i ui-bubble-icon" />}</Show>;
  return (
    <div class={`ui-bubble ${props.flow ? 'ui-bubble-flow ' : ''}${props.class ?? ''}`.trim()} data-kind={props.kind ?? 'plain'} data-point={props.at === undefined ? undefined : props.point ?? 'down'}
      role={props.live === 'assertive' ? 'alert' : 'status'} style={{ ...props.style, '--at': `${props.at ?? 0}px` }}>
      <Show when={!props.flow}><Sign /></Show>
      <div class="ui-bubble-text"><Show when={props.flow}><Sign /></Show>{props.children}</div>
      <Show when={props.actions?.length}><div class="ui-bubble-actions"><For each={props.actions}>{(a) => <Button kind={a.kind} icon={a.icon} sfx={a.sfx} onClick={() => a.onClick()}>{a.name}</Button>}</For></div></Show>
      <Show when={props.onClose}><button type="button" class="ui-bubble-x" aria-label={t('close')} title={t('close')} data-sfx="close" onClick={() => props.onClose?.()}><Icon name="x" class="ui-i" /></button></Show>
    </div>
  );
};

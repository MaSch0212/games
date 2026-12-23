// What stands in place of something that is missing: it failed, or there is nothing yet. Pim, one sentence, and one
// button that helps. While what is there can still be used, only the line about the connection (OfflineLine).
import { Show } from 'solid-js';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { Button } from './Button';
import { Card } from './Card';
import { Pim, type Mood } from './Pim';
import './state-card.css';

const { t } = createI18n({ en: { offline: 'No connection', again: 'Try again' }, de: { offline: 'Keine Verbindung', again: 'Erneut versuchen' } });

export function StateCard(props: {
  mood: Mood; title: string; text?: string;
  action?: { name: string; icon?: string; kind?: 'gold' | 'raised'; onClick?: () => void; href?: string };
  /** it went wrong: read out at once */
  failed?: boolean;
  /** it stands alone in place of a whole play area: larger, with the button below the words */
  large?: boolean;
}) {
  // (the picture has empty room round him, which `ui-pim-close` takes away)
  const size = () => (!props.large ? 96 : playLayout() === 'phone' ? 131 : playLayout() === 'phone-side' ? 143 : 168);
  return (
    <div class="ui-state" classList={{ 'ui-state-large': props.large }} role={props.failed ? 'alert' : 'status'}>
      <Card class="ui-state-card" lit={props.large}>
        <div class="ui-state-pim" classList={{ 'ui-pim-close': props.large }}><Pim mood={props.mood} size={size()} motion={props.mood === 'happy' ? 'hop' : 'none'} /></div>
        <div class="ui-state-text">
          <strong>{props.title}</strong>
          <Show when={props.text}><p>{props.text}</p></Show>
        </div>
        <Show when={props.action}>{(a) => <Button kind={a().kind ?? 'gold'} icon={a().icon} href={a().href} onClick={() => a().onClick?.()}>{a().name}</Button>}</Show>
      </Card>
    </div>
  );
}

/** On top of a page that still works without a connection; `text` says what waits for it. */
export const OfflineLine = (props: { text: string; onRetry: () => void }) => (
  <div class="ui-offline" role="status">
    <Icon name="cloud-off" class="ui-i" />
    <span class="ui-offline-text"><strong>{t('offline')}</strong><span>{props.text}</span></span>
    <Button icon="rotate-ccw" onClick={() => props.onRetry()}>{t('again')}</Button>
  </div>
);

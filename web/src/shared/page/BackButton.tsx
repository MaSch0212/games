// The way back, top left on every page and in every play area: to the page this one was opened from, else to its
// parent (shared/BackLink.tsx). Its arrow alone on a phone, with the name where there is room.
import { A } from '@solidjs/router';
import { useBack, type BackTo } from '../BackLink';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import '../ui/base.css';
import '../ui/button.css';
import './back-button.css';

const { t } = createI18n({ en: { back: 'Back: {to}' }, de: { back: 'Zurück: {to}' } });

/** `onLeave`: asked first (an unsaved level); the link is followed only when it does not prevent the click. `named`: with its name on a phone too. */
export function BackButton(props: BackTo & { onLeave?: (e: MouseEvent) => void; named?: boolean }) {
  const back = useBack(() => ({ href: props.href, label: props.label }));
  return (
    <A href={back.to().href} class={`ui-btn ui-raised ui-back ${props.named ? 'ui-back-named' : ''}`.trim()} end aria-label={t('back', { to: back.to().label })} title={t('back', { to: back.to().label })} data-sfx="close"
      onClick={(e) => { props.onLeave?.(e); back.onClick(e); }}>
      <span class="ui-back-arrow"><Icon name="arrow-left" class="ui-i" /></span>
      <span class="ui-back-name">{back.to().label}</span>
    </A>
  );
}

/** Looks like the way back, but leads back inside something (a drawer that was turned over). */
export const BackArrow = (props: { label: string; onClick: () => void }) => (
  <button type="button" class="ui-btn ui-raised ui-back ui-back-arrow-only" aria-label={props.label} title={props.label} data-sfx="close" onClick={() => props.onClick()}>
    <span class="ui-back-arrow"><Icon name="arrow-left" class="ui-i" /></span>
  </button>
);

// A dialog over the page (docs/ui-style.md). Upright its picture is on top and everything centred; on a phone on its
// side the picture stands at the left, so nothing has to be scrolled. The content scrolls, title and buttons stay.
import { Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { createI18n } from '../i18n';
import { Button } from './Button';
import { dismiss, useOverlay } from './overlay';
import './veil.css';
import './dialog.css';

const { t } = createI18n({ en: { close: 'Close' }, de: { close: 'Schließen' } });

export type DialogProps = {
  label: string;
  title?: JSX.Element;
  picture?: JSX.Element;
  /** its buttons: beside each other while they fit, the one most want last (right), or on top when they stand below each other */
  actions?: JSX.Element;
  /** px on screens with room; a phone's dialog is 350 at most */
  width?: number;
  /** the whole screen on a phone (help, a guide) */
  full?: boolean;
  /** text at the left instead of the middle (help, forms) */
  text?: 'center' | 'start';
  role?: 'dialog' | 'alertdialog';
  opener?: HTMLElement;
  /** given: a cross, Escape and a tap beside it close it; missing: only its own buttons end it */
  onClose?: () => void;
  /** false: it can be closed, but its buttons say it (a question) */
  cross?: boolean;
  class?: string;
  children?: JSX.Element;
};

function Body(props: DialogProps) {
  let el!: HTMLDivElement;
  const overlay = { el: () => el, opener: () => props.opener, get onClose() { return props.onClose; }, modal: true };
  useOverlay(overlay);
  return (
    <>
      <div class="ui-veil" onClick={() => dismiss(overlay)} />
      <div class="ui-dialog-room">
        <div class={`ui-dialog ${props.class ?? ''}`.trim()} classList={{ 'ui-dialog-full': props.full, 'ui-dialog-start': props.text === 'start', 'ui-dialog-pic': !!props.picture }}
          ref={el} role={props.role ?? 'dialog'} aria-modal="true" aria-label={props.label} tabIndex={-1} style={{ '--w': props.width ? `${props.width}px` : undefined }}>
          <Show when={props.picture}><div class="ui-dialog-picture">{props.picture}</div></Show>
          <div class="ui-dialog-main">
            <Show when={props.title}><h2 class="ui-dialog-title">{props.title}</h2></Show>
            <Show when={props.children}><div class="ui-dialog-text">{props.children}</div></Show>
            <Show when={props.actions}><div class="ui-dialog-actions">{props.actions}</div></Show>
          </div>
          <Show when={props.onClose && props.cross !== false}><Button class="ui-dialog-x" shape="round" icon="x" label={t('close')} sfx="close" onClick={() => props.onClose!()} /></Show>
        </div>
      </div>
    </>
  );
}
export const Dialog = (props: DialogProps) => <Portal><Body {...props} /></Portal>;

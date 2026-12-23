// Arrow buttons beside the board, for who does not like to swipe: a press steps, holding it walks on.
import { For, onCleanup } from 'solid-js';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import './arrow-pad.css';

const { t } = createI18n({
  en: { pad: 'Arrow buttons', up: 'Up', left: 'Left', down: 'Down', right: 'Right' },
  de: { pad: 'Pfeiltasten', up: 'Hoch', left: 'Links', down: 'Runter', right: 'Rechts' },
});
const REST = 300, REPEAT = 130; // ms: before it walks on, per step then

export type Arrow = 'up' | 'left' | 'down' | 'right';
export function ArrowPad(props: { onStep: (to: Arrow) => void }) {
  let rest: ReturnType<typeof setTimeout> | undefined, walk: ReturnType<typeof setInterval> | undefined;
  const stop = () => { clearTimeout(rest); clearInterval(walk); };
  const press = (to: Arrow) => { stop(); props.onStep(to); rest = setTimeout(() => { walk = setInterval(() => props.onStep(to), REPEAT); }, REST); };
  addEventListener('blur', stop);
  onCleanup(() => { stop(); removeEventListener('blur', stop); });
  return (
    <div class="ui-pad" role="group" aria-label={t('pad')} data-sfx="none">
      <For each={['up', 'left', 'down', 'right'] as Arrow[]}>{(to) => (
        <button type="button" class="ui-btn ui-raised ui-tile" data-to={to} aria-label={t(to)}
          onPointerDown={(e) => { e.preventDefault(); if (e.isPrimary !== false && !e.button) press(to); }} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => { if (e.detail === 0) props.onStep(to); /* by Enter or a screen reader */ }}>
          <Icon name={`chevron-${to}`} class="ui-i" />
        </button>
      )}</For>
    </div>
  );
}

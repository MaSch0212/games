// Every special tile type is explained the first time a level contains it ("basic" is shown on the very first level).
// The controls ("touch" on touch screens, "keys" elsewhere) are explained on the first level played on such a device.
import { For, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { t } from '../i18n';
import { dpadShown, leftHanded, setDpadShown, setLeftHanded } from '../state/prefs';
import { drawIllustration } from './paint.js';

export const CONTROLS = ['touch', 'keys'];
const ROWS: Record<string, { icon: string; key: string }[]> = {
  touch: [
    { icon: 'arrow-right', key: 'swipe' }, { icon: 'play', key: 'hold' }, { icon: 'chevron-right', key: 'tap' },
    { icon: 'rotate-ccw', key: 'restart' },
  ],
  keys: [
    { icon: 'chevron-right', key: 'move' }, { icon: 'undo-2', key: 'undo' }, { icon: 'rotate-ccw', key: 'restart' },
    { icon: 'lightbulb', key: 'tip' },
  ],
};

function Controls(props: { id: string }) {
  return (
    <>
      <ul class="tut-controls">
        <For each={ROWS[props.id]}>
          {(r) => <li><Icon name={r.icon} /><span>{t(`f.${props.id}.${r.key}`)}</span></li>}
        </For>
      </ul>
      <Show when={props.id === 'touch'}>
        <label class="switch">
          <input type="checkbox" role="switch" checked={dpadShown()} onChange={(e) => setDpadShown(e.currentTarget.checked)} />
          <span>{t('dpadShow')}</span>
        </label>
        <label class="switch">
          <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
          <span>{t('leftHanded')}</span>
        </label>
      </Show>
    </>
  );
}

export function TutorialDialog(props: { features: string[]; review?: boolean; onClose: () => void }) {
  const ids = props.features;
  const tiles = ids.filter((id) => !CONTROLS.includes(id));
  const title = props.review ? t('howTo')
    : ids.includes('basic') ? t('tutWelcome')
    : !tiles.length ? t('tutControls')
    : tiles.length === 1 ? t('tutNew1') : t('tutNewN');
  let ok!: HTMLButtonElement;
  onMount(() => queueMicrotask(() => ok.focus()));

  return (
    <div id="tutorial" class="overlay">
      <div class="dialog wide">
        <h2>{title}</h2>
        <div id="tut-body">
          <For each={ids}>
            {(id) => (
              <div class="tut">
                <Show when={!props.review && tiles.length > 1 && !CONTROLS.includes(id)}><span class="new">{t('tutNewTag')}</span></Show>
                <h3>{t(`f.${id}.title`)}</h3>
                <Show when={CONTROLS.includes(id)} fallback={
                  <>
                    <canvas ref={(c) => drawIllustration(c, id)} />
                    <p>{t(`f.${id}.text`)}</p>
                  </>
                }>
                  <Controls id={id} />
                </Show>
              </div>
            )}
          </For>
        </div>
        <div class="row"><button ref={ok} type="button" class="primary" onClick={() => props.onClose()}>{props.review ? t('close') : t('tutGo')}</button></div>
      </div>
    </div>
  );
}

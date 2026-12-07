// Every special tile type is explained the first time a level contains it ("basic" is shown on the very first level).
import { For, onMount, Show } from 'solid-js';
import { t } from '../i18n';
import { drawIllustration } from './paint.js';

export function TutorialDialog(props: { features: string[]; review?: boolean; onClose: () => void }) {
  const ids = props.features;
  const title = props.review ? t('howTo') : ids.length === 1 && ids[0] === 'basic' ? t('tutWelcome') : ids.length === 1 ? t('tutNew1') : t('tutNewN');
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
                <Show when={!props.review && ids.length > 1}><span class="new">{t('tutNewTag')}</span></Show>
                <h3>{t(`f.${id}.title`)}</h3>
                <canvas ref={(c) => drawIllustration(c, id)} />
                <p>{t(`f.${id}.text`)}</p>
              </div>
            )}
          </For>
        </div>
        <div class="row"><button ref={ok} type="button" class="primary" onClick={() => props.onClose()}>{props.review ? t('close') : t('tutGo')}</button></div>
      </div>
    </div>
  );
}

// Every special tile type is explained the first time a level contains it ("basic" is shown on the very first level).
// The controls ("touch" on touch screens, "keys" elsewhere) are explained on the first level played on such a device.
import { createSignal, For, Show } from 'solid-js';
import { HelpBook } from '../../shared/HelpBook';
import { Icon } from '../../shared/Icon';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { t } from '../i18n';
import { dpadShown, leftHanded, setDpadShown, setLeftHanded } from '../state/prefs';
import { RULES, TutorialScene } from './TutorialScene';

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
      {/* both switches on every device: the arrow buttons help with a mouse too */}
      <label class="switch">
        <input type="checkbox" role="switch" checked={dpadShown()} onChange={(e) => setDpadShown(e.currentTarget.checked)} />
        <span>{t('dpadShow')}</span>
      </label>
      <label class="switch">
        <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
        <span>{t('leftHanded')}</span>
      </label>
    </>
  );
}

/** much: so much is new (a level outside the campaign) that the player is asked first (shared/MuchNew.tsx). */
export function TutorialDialog(props: { features: string[]; review?: boolean; much?: Much; onClose: () => void }) {
  const [asked, setAsked] = createSignal(!props.much);
  const ids = props.features;
  const tiles = ids.filter((id) => !CONTROLS.includes(id));
  const title = props.review ? t('howTo')
    : ids.includes('basic') ? t('tutWelcome')
    : !tiles.length ? t('tutControls')
    : tiles.length === 1 ? t('tutNew1') : t('tutNewN');

  // a topic per feature (shared/HelpBook.tsx), a card per rule of it: a scene that shows that one rule, and a line
  // about it; the controls are a card of rows and switches, without a scene
  return (
    <Show when={asked()} fallback={<MuchNew much={props.much!} onStay={() => setAsked(true)} />}>
    <HelpBook
      class="crates-book"
      title={title}
      contents={props.review}
      closable={props.review}
      doneLabel={props.review ? t('close') : t('tutGo')}
      onClose={() => props.onClose()}
      groups={[{
        id: 'how', label: t('howTo'),
        topics: ids.map((id) => ({
          id, label: t(`f.${id}.title`),
          cards: CONTROLS.includes(id) ? [{ body: () => <Controls id={id} /> }] : (RULES[id] ?? [null]).map((scene, k) => ({
            tag: k === 0 && !props.review && tiles.length > 1 ? t('tutNewTag') : undefined,
            scene: () => <TutorialScene id={id} scene={scene ?? undefined} active={() => true} />,
            body: () => <p>{t(`f.${id}.r${k + 1}`)}</p>,
          })),
        })),
      }]}
    />
    </Show>
  );
}

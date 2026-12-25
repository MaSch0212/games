// The help (shared/HelpBook.tsx): the basics, a topic for the special jewels and for each goal and obstacle, and the
// controls, each card with a small board that plays in a loop and a line about it. Opened by the player (`review`) it has
// the list of topics; by itself (a first level, something new) only those cards.
import { createSignal, For, Show, type JSX } from 'solid-js';
import { HelpBook, HelpSwitch } from '../../shared/HelpBook';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { MOVE_BONUS } from '../core/engine.js';
import { t } from '../i18n';
import { TutorialScene } from './TutorialScene';
import { pagesOf } from './tutorial-scenes';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** much: so much is new (a level outside the campaign) that the player is asked first. turn: the level is played by turning. */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; much?: Much; turn?: boolean; onClose: () => void }) {
  const h = props, [asked, setAsked] = createSignal(!h.much);
  const controls = () => [h.turn ? 'turn' : 'swap', ...(touchScreen() ? [] : ['keys', 'tip', 'undo', 'restart'])];
  const card = (scene: string, words: string, title?: string) => ({ title, scene: () => <TutorialScene id={scene} />, body: (): JSX.Element => <p>{words}</p> });
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
      <HelpBook
        title={h.review || h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
        contents={h.review} closable={h.review} doneLabel={t('gotIt')} onClose={() => h.onClose()}
        groups={[{
          id: 'how', label: t('tut.title'),
          topics: [
            ...(h.basics ? [{ id: 'basics', label: t('tut.basics'), cards: ['swap', 'cascade', 'win'].map((s) => card(s, t(`basics.${s}`, { b: MOVE_BONUS }), t(`basics.${s}.title`))) }] : []),
            ...h.feats.map((f) => ({ id: f, label: t(`feat.${f}.title`), cards: pagesOf(f).map((p) => card(p, t(`page.${p}`))) })),
            ...(h.basics ? [{
              id: 'controls', label: t('tut.controls'),
              cards: [{
                body: () => <>
                  <dl class="jewels-tut-controls"><For each={controls()}>{(id) => <><dt>{t(`how.${id}`)}</dt><dd>{t(`how.${id}.${touchScreen() ? 'touch' : 'mouse'}`)}</dd></>}</For></dl>
                  <HelpSwitch label={t('leftHanded')} on={leftHanded()} onChange={setLeftHanded} />
                </>,
              }],
            }] : []),
          ],
        }]}
      />
    </Show>
  );
}

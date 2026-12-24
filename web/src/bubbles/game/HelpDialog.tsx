// The help (shared/HelpBook.tsx): the basics, a topic for each special bubble and the controls, each card with a
// little scene that plays in a loop and a line about it. Opened by the player (`review`: Help, or the menu) it has
// the list of topics; by itself (a first level, a new bubble) only those cards.
import { createSignal, For, Show } from 'solid-js';
import { HelpBook, HelpSwitch } from '../../shared/HelpBook';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { t } from '../i18n';
import { TutorialScene } from './TutorialScene';
import { pagesOf } from './tutorial-scenes.js';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** What the controls card lists: on a touch screen the buttons speak for themselves; Zen has no way back and no restart, Rush no way back. */
const controls = (mode?: 'zen' | 'rush') => ['aim', 'shoot', 'swap', ...(touchScreen() || mode === 'zen' ? [] : mode === 'rush' ? ['fast', 'restart'] : ['undo', 'restart'])];
const on = () => true; // (the viewer builds only the card shown: its scene plays from the start)

/** mode: the help of Zen or Rush, with its rules first. much: so much is new (a level outside the campaign) that the player is asked first (shared/MuchNew.tsx). */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; much?: Much; mode?: 'zen' | 'rush'; onClose: () => void }) {
  const h = props;
  const [asked, setAsked] = createSignal(!h.much);
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
    <HelpBook
      title={h.mode ? t(`${h.mode}Title`) : h.review || h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
      contents={h.review}
      closable={h.review}
      doneLabel={t('gotIt')}
      onClose={() => h.onClose()}
      groups={[{
        id: 'how', label: t('tut.title'),
        topics: [
          ...(h.mode ? [{ id: h.mode, label: t(`${h.mode}Title`), cards: [{ body: () => <><p>{t(`${h.mode!}.help`)}</p><p>{t(`${h.mode!}Rules`)}</p></> }] }] : []),
          ...(h.basics ? [{
            id: 'basics', label: t('tut.basics'),
            cards: (['match', 'drop', 'swap', 'bounce', 'tall', 'stars'] as const).slice(0, h.mode ? 4 : 6).map((s, i) => ({
              title: t(`tut.${i + 1}.title`),
              scene: () => <TutorialScene id={s} active={on} />,
              body: () => <p>{t(`tut.${i + 1}`)}</p>,
            })),
          }] : []),
          // a feature may take several pages (tutorial-scenes.js PAGES), each with its scene and line
          ...h.feats.map((f) => ({
            id: f, label: t(`feat.${f}.title`),
            cards: pagesOf(f).map((p, k) => ({
              scene: () => <TutorialScene id={p} active={on} />,
              body: () => <p>{t(k ? `page.${p}` : `feat.${f}.text`)}</p>,
            })),
          })),
          ...(h.basics ? [{
            id: 'controls', label: t('tut.controls'),
            cards: [{
              body: () => (
                <>
                  <dl class="bubbles-tut-controls">
                    <For each={controls(h.mode)}>{(id) => <><dt>{t(`how.${id}`)}</dt><dd>{t(`how.${id}.${touchScreen() ? 'touch' : 'mouse'}`)}</dd></>}</For>
                  </dl>
                  <HelpSwitch label={t('leftHanded')} on={leftHanded()} onChange={setLeftHanded} />
                </>
              ),
            }],
          }] : []),
        ],
      }]}
    />
    </Show>
  );
}

// The help (shared/HelpBook.tsx): the basics, a topic for the special jewels and for each goal and obstacle, and the
// controls, each card with a small board that plays in a loop and a line about it. Opened by the player (`review`) it has
// the list of topics; by itself (a first level, something new) only those cards.
import { createSignal, For, Show, type JSX } from 'solid-js';
import { HelpBook, HelpSwitch } from '../../shared/HelpBook';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { t as words } from '../arcade-strings';
import { CLASSIC_SAFE, TIME_JEWEL_MS } from '../core/arcade.js';
import { MOVE_BONUS } from '../core/engine.js';
import { t } from '../i18n';
import type { Mode } from '../state/arcade';
import { TutorialScene } from './TutorialScene';
import { pagesOf, SCENES } from './tutorial-scenes';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** much: so much is new (a level outside the campaign) that the player is asked first. turn: it is played by turning. puzzle: it has no tips. mode: the help of a mode, with its rules first. */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; much?: Much; turn?: boolean; puzzle?: boolean; mode?: Mode; onClose: () => void }) {
  const h = props, [asked, setAsked] = createSignal(!h.much);
  const controls = () => [h.turn ? 'turn' : 'swap', ...(touchScreen() ? [] : [h.turn ? 'keysTurn' : 'keys', ...(h.mode === 'rush' ? ['restart'] : h.mode ? ['tip'] : [...(h.puzzle ? [] : ['tip']), 'undo', 'restart'])])];
  // a mode has no goal and no moves to run out of, and where jewels turn nobody swaps
  const basics = () => ['swap', 'no', 'cascade', 'win'].filter((s) => !(h.mode && s === 'win') && !(h.turn && (s === 'swap' || s === 'no')));
  /** A mode without a scene of its own shows its obstacle's, or a swap. */
  const sceneOf = (mode: Mode) => ({ lanterns: 'lantern', dig: 'stone' } as Partial<Record<Mode, string>>)[mode] ?? (SCENES[mode] ? mode : 'swap');
  /** `note`: good to know but not needed, in small print. */
  const card = (scene: string, words: string, title?: string, note?: string) => ({ title, scene: () => <TutorialScene id={scene} />, body: (): JSX.Element => <p>{words}</p>, about: note ? (): JSX.Element => <p>{note}</p> : undefined });
  const NOTES = [...(h.mode ? [] : ['ember']), 'win', 'frost', 'chain', 'stone', 'turn'], note = (id: string) => (NOTES.includes(id) ? t(`note.${id}`, { b: MOVE_BONUS }) : undefined);
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
      <HelpBook
        title={h.mode ? words(h.mode) : h.review || h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
        contents={h.review} closable={h.review} doneLabel={t('gotIt')} onClose={() => h.onClose()}
        groups={[{
          id: 'how', label: t('tut.title'),
          topics: [
            ...(h.mode ? [{ id: h.mode, label: words(h.mode), cards: [card(sceneOf(h.mode), words(`${h.mode}.help`, { s: TIME_JEWEL_MS / 1000 }), undefined, h.mode === 'classic' || h.mode === 'rush' ? words(`${h.mode}.note`, { n: CLASSIC_SAFE }) : undefined)] }] : []),
            ...(h.basics ? [{ id: 'basics', label: t('tut.basics'), cards: basics().map((s) => card(s, t(`basics.${s}`), t(`basics.${s}.title`), note(s))) }] : []),
            ...h.feats.map((f) => ({ id: f, label: t(`feat.${f}.title`), cards: pagesOf(f, h.turn).map((p) => card(p, t(`page.${p}`), undefined, note(p))) })),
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

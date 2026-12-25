// The help (shared/HelpBook.tsx): the basics, a topic for each extra and the controls, each card with a little scene that
// plays in a loop and a line about it. Opened by the player (`review`) it has the list of topics; by itself (a first
// level, a new extra) only those cards.
import { createSignal, For, Show } from 'solid-js';
import { HelpBook, HelpSwitch } from '../../shared/HelpBook';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { leftHanded, setLeftHanded, touchScreen } from '../../shared/prefs';
import { t } from '../i18n';
import { HelpScene } from './HelpScene';

export const BASICS = ['drag', 'color', 'wide', 'room', 'moves'];
/** The cards with small print under them: good to know, not needed. */
const MORE = ['drag', 'color', 'moves', 'latch', 'paint'];
/** On a touch screen the buttons speak for themselves. */
const controls = () => ['drag', 'out', ...(touchScreen() ? [] : ['keys', 'undo', 'restart', 'tip'])];

/** met: which extras the player has met, when others are listed too: those say so. much: so much is new (a level outside the campaign) that the player is asked first (shared/MuchNew.tsx). */
export function HelpDialog(props: { basics: boolean; feats: string[]; met?: (f: string) => boolean; review?: boolean; much?: Much; onClose: () => void }) {
  const h = props;
  const [asked, setAsked] = createSignal(!h.much);
  const card = (id: string, prefix: string) => ({ scene: () => <HelpScene id={id} />, body: () => <p>{t(prefix + id)}</p>, about: MORE.includes(id) ? () => <p>{t(`more.${id}`)}</p> : undefined });
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
      <HelpBook
        title={h.review || h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
        contents={h.review} closable={h.review} doneLabel={t('gotIt')} onClose={() => h.onClose()}
        groups={[{
          id: 'how', label: t('tut.title'),
          topics: [
            ...(h.basics ? [{ id: 'basics', label: t('tut.basics'), cards: BASICS.map((id) => ({ title: t(`tut.${id}.title`), ...card(id, 'tut.') })) }] : []),
            ...h.feats.map((f) => ({ id: f, label: t(`feat.${f}.title`), note: !h.met || h.met(f) ? undefined : t('notMet'), cards: [card(f, 'feat.')] })),
            ...(h.basics ? [{
              id: 'controls', label: t('tut.controls'),
              cards: [{
                body: () => (
                  <>
                    <dl class="escape-controls"><For each={controls()}>{(id) => <><dt>{t(`how.${id}`)}</dt><dd>{t(`how.${id}.${touchScreen() ? 'touch' : 'mouse'}`)}</dd></>}</For></dl>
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

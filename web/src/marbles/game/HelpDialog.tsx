// The help (shared/HelpBook.tsx). Opened by the player (`review`) it is the whole of it: how to play (the basics, the controls,
// a topic for each extra) and what is good to know, as two halves of one list. Opened by itself before a level it holds only
// what the level brings that is new: three cards to start with on the first level, or its new extras. Every card is a small
// board told in steps (help-scenes.ts), a short sentence each.
import { createSignal, Show } from 'solid-js';
import { HelpBook, type HelpCard, type HelpGroup, HelpSwitch } from '../../shared/HelpBook';
import { type Much, MuchNew } from '../../shared/MuchNew';
import { leftHanded, setLeftHanded, touchScreen } from '../../shared/prefs';
import { t } from '../i18n';
import { BASICS, GUIDE, SCENES, START } from './help-scenes';
import { HelpScene } from './HelpScene';

const hand = () => (touchScreen() ? 'touch' : 'mouse');
const sceneCard = (id: string, title?: string): HelpCard => ({ title, scene: (step) => <HelpScene id={id} step={step} />, steps: SCENES[id]!.steps.map((_, i) => t(`scene.${id}.${i + 1}`)) });
const titled = (id: string) => sceneCard(id, t(`scene.${id}.title`));

const controls = (): HelpCard[] => [
  { title: t('ctl.open.title'), scene: () => <HelpScene id="open" step={() => 1} hand={hand()} />, body: () => <><p>{t(`ctl.open.${hand()}`)}</p><p class="marbles-help-more">{t(`ctl.open.more.${hand()}`)}</p></> },
  ...(touchScreen() ? [] : [{ title: t('ctl.keys.title'), body: () => <p>{t('ctl.keys.mouse')}</p> }]),
  { title: t('ctl.undo.title'), body: () => <><p>{t(`ctl.undo.${hand()}`)}</p><p class="marbles-help-more">{t(`ctl.undo.more.${hand()}`)}</p>{touchScreen() && <HelpSwitch label={t('leftHanded')} on={leftHanded()} onChange={setLeftHanded} />}</> },
];

/** met: which extras the player has met, when others are listed too: those say so. much: so much is new (a level outside the campaign) that the player is asked first (shared/MuchNew.tsx). */
export function HelpDialog(props: { basics: boolean; feats: string[]; met?: (f: string) => boolean; review?: boolean; much?: Much; onClose: () => void }) {
  const h = props;
  const [asked, setAsked] = createSignal(!h.much);
  const groups = (): HelpGroup[] => [
    {
      id: 'how', label: t('tut.title'),
      topics: [
        ...(h.basics ? [{ id: 'basics', label: t('tut.basics'), cards: (h.review ? BASICS : START).map(titled) }] : []),
        ...(h.basics && h.review ? [{ id: 'controls', label: t('tut.controls'), cards: controls() }] : []),
        ...h.feats.map((f) => ({ id: f, label: t(`feat.${f}.title`), note: !h.met || h.met(f) ? undefined : t('notMet'), cards: [sceneCard(f)] })),
      ],
    },
    ...(h.review ? [{ id: 'guide', label: t('tut.guide'), short: t('tut.guideShort'), topics: GUIDE.map((id) => ({ id: `guide.${id}`, label: t(`scene.${id}.title`), cards: [sceneCard(id)] })) }] : []),
  ];
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
      <HelpBook
        title={h.review ? t('help') : h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
        contents={h.review} closable={h.review} doneLabel={t('gotIt')} onClose={() => h.onClose()} groups={groups()}
      />
    </Show>
  );
}

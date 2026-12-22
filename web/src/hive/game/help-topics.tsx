// What Hive's help holds, as topics of the shared help viewer (shared/HelpBook.tsx): how to play (the basics, the
// controls, a topic per clue) and the solving techniques, each technique's worked examples as cards with steps.
import { Show } from 'solid-js';
import type { HelpGroup, HelpTopic } from '../../shared/HelpBook';
import { Icon } from '../../shared/Icon';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { Pips } from '../Stars';
import { ControlScene } from './ControlScene';
import { GuideScene } from './GuideScene';
import { TutorialScene } from './TutorialScene';
import { GUIDE, GUIDE_ORDER, GUIDE_TIER, guideSteps } from './guide-scenes.js';
import { CARDS, CONTROLS } from './tutorial-scenes.js';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const on = () => true; // (the viewer builds only the card shown: its scene plays from the start)

/** The topic of a clue (or the basics): a card per scene of it. */
const clueTopic = (f: string): HelpTopic => ({
  id: f,
  label: f === 'basics' ? t('tut.basics') : t(`feat.${f}.title`),
  cards: (CARDS[f as keyof typeof CARDS] ?? []).map((scene) => ({
    scene: () => <TutorialScene id={scene} active={on} />,
    body: () => <p>{t(`scene.${scene}`)}</p>,
  })),
});

const controlsTopic = (): HelpTopic => ({
  id: 'controls',
  label: t('tut.controls'),
  cards: CONTROLS.map((id) => ({
    scene: () => <ControlScene id={id} touch={touchScreen()} active={on} />,
    body: () => (
      <>
        <p>{t(`ctl.${id}.${touchScreen() ? 'touch' : 'mouse'}`)}</p>
        {id === 'pause' && <p>{t('swiftHelp')}</p>}
        {/* a touch screen's buttons stand at the side of the board: which side, here (shared with the other games) */}
        {id === CONTROLS[CONTROLS.length - 1] && touchScreen() && (
          <label class="switch">
            <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
            <span>{t('leftHanded')}</span>
          </label>
        )}
      </>
    ),
  })),
});

/** How to play: the basics and the controls (with `basics`), then the clues in `feats`. */
export function howGroup(basics: boolean, feats: string[]): HelpGroup {
  return { id: 'how', label: t('tut.title'), topics: [...(basics ? [clueTopic('basics'), controlsTopic()] : []), ...feats.map(clueTopic)] };
}

/**
 * The line that says which kinds of clue a technique works with (none for the honey left: the sign is the clue).
 * Together and apart have their own: only numbers on cells and line clues can be marked.
 */
const ANY: Record<string, string | undefined> = {
  single: 'guide.any', run: 'guide.any.run', inside: 'guide.any', count: 'guide.any', overlap: 'guide.any', holds: 'guide.any', three: 'guide.any',
};
/** A technique's topic id in the help. */
export const techTopic = (tech: string) => 'tech.' + tech;

/** The solving techniques, easiest first (`only`: just these, in the guide's order): an example per card. */
export function techGroup(only?: string[]): HelpGroup {
  return {
    id: 'tech', label: t('guide.title'), short: t('guide.short'),
    topics: GUIDE_ORDER.filter((tech: string) => !only || only.includes(tech)).map((tech: string) => {
      const tier = GUIDE_TIER[tech as keyof typeof GUIDE_TIER];
      return {
        id: techTopic(tech), label: t(`tech.${tech}.name`), tier, note: t('guide.from', { tier: t('label.' + TIERS[tier - 1]) }),
        cards: (GUIDE[tech as keyof typeof GUIDE] as { id: string; tier?: number }[]).map((example) => {
          const from = example.tier ?? tier;
          return {
            title: t(`guide.${tech}.${example.id}`),
            scene: (step: () => number) => <GuideScene tech={tech} example={example} active={on} step={step} />,
            steps: guideSteps(tech, example).map((s: { key: string }) => t(s.key)),
            about: () => (
              <>
                <p>{t(`tech.${tech}.text`)}</p>
                {/* the examples mostly show numbers on cells: the technique is not theirs alone */}
                <Show when={ANY[tech]}>{(key) => <p class="hive-guide-any"><Icon name="info" /> {t(key())}</p>}</Show>
                <p class="hive-guide-from level-tier" data-tier={from}>{t('guide.from', { tier: t('label.' + TIERS[from - 1]) })} <span class="pips"><Pips tier={from} /></span></p>
              </>
            ),
          };
        }),
      };
    }),
  };
}

/** Where a tip's technique and variation stand in the help: the topic and the card of that example. */
export function techStart(tech: string, variant?: string | null) {
  const examples = (GUIDE[tech as keyof typeof GUIDE] ?? []) as { id: string }[];
  return { topic: techTopic(tech), card: Math.max(0, examples.findIndex((e) => e.id === variant)) };
}

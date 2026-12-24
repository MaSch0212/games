// What Hive's help holds, as topics of the shared help viewer (shared/HelpBook.tsx): how to play (the basics, the
// controls, a topic per clue) and the solving techniques, each technique's worked examples as cards with steps.
import { For, Show } from 'solid-js';
import { type HelpGroup, HelpSwitch, type HelpTopic } from '../../shared/HelpBook';
import { Icon } from '../../shared/Icon';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { ControlScene } from './ControlScene';
import { GuideScene } from './GuideScene';
import { TutorialScene } from './TutorialScene';
import { GUIDE, GUIDE_ALL, GUIDE_ORDER, GUIDE_RARE, GUIDE_TIER, guideSteps } from './guide-scenes.js';
import { CARDS, CONTROLS } from './tutorial-scenes.js';
import './help.css';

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
        {id === 'open' && !touchScreen() && (
          <>
            <p>{t('keys.or')}</p>
            <dl class="hive-keys">
              <dt><For each={['←', '↑', '↓', '→']}>{(k) => <kbd>{k}</kbd>}</For></dt><dd>{t('keys.choose')}</dd>
              <dt><kbd>H</kbd></dt><dd>{t('keys.honey')}</dd>
              <dt><kbd>E</kbd></dt><dd>{t('keys.empty')}</dd>
            </dl>
          </>
        )}
        {id === 'pause' && <p>{t('swiftHelp')}</p>}
        {/* a touch screen's buttons stand at the side of the board: which side, here (shared with the other games) */}
        {id === CONTROLS[CONTROLS.length - 1] && touchScreen() && (
          <HelpSwitch label={t('leftHanded')} on={leftHanded()} onChange={setLeftHanded} />
        )}
      </>
    ),
  })),
});

/** Before the very first level: only what it takes to start, in three cards. All of it, and the rest, is in Help. */
const firstTopic = (): HelpTopic => ({
  id: 'basics',
  label: t('tut.basics'),
  cards: [
    { scene: () => <TutorialScene id="count" active={on} />, body: () => <p>{t('first.count')}</p> },
    { scene: () => <ControlScene id="open" touch={touchScreen()} active={on} />, body: () => <p>{t(`first.say.${touchScreen() ? 'touch' : 'mouse'}`)}</p> },
    { scene: () => <TutorialScene id="mistake" active={on} />, body: () => <p>{t('first.mistake')}</p> },
  ],
});

/** How to play: the basics and the controls (with `basics`; `first`: only the three cards to start with), then the clues in `feats`. */
export function howGroup(basics: boolean, feats: string[], first = false): HelpGroup {
  return { id: 'how', label: t('tut.title'), topics: [...(!basics ? [] : first ? [firstTopic()] : [clueTopic('basics'), controlsTopic()]), ...feats.map(clueTopic)] };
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

/**
 * The solving techniques, easiest first, an example per card. `techs`: only these techniques (the ones a player has
 * been taught; the rest is counted in a line under the list). `examples`: only these examples (what a level brings).
 */
export function techGroup(opts: { techs?: string[]; examples?: { tech: string; id: string }[] } = {}): HelpGroup {
  // (a technique off the ladder only when it is asked for by name: GUIDE_RARE)
  const shown = (tech: string) => (opts.examples ? opts.examples.some((e) => e.tech === tech) : opts.techs ? opts.techs.includes(tech) : !GUIDE_RARE.includes(tech));
  // (a technique off the ladder is not one to come: GUIDE_RARE)
  const hidden = GUIDE_ORDER.filter((tech: string) => !shown(tech)).length;
  return {
    id: 'tech', label: t('guide.title'), short: t('guide.short'),
    more: opts.techs && hidden ? t(hidden === 1 ? 'guide.more1' : 'guide.moreN', { n: hidden }) : undefined,
    topics: GUIDE_ALL.filter(shown).map((tech: string) => {
      const tier = GUIDE_TIER[tech as keyof typeof GUIDE_TIER], rare = GUIDE_RARE.includes(tech);
      // (where it is asked: from a tier on, or only in levels marked unfair)
      const where = (from: number) => (rare ? t('guide.only') : t('guide.from', { tier: t('label.' + TIERS[from - 1]) }));
      return {
        id: techTopic(tech), label: t(`tech.${tech}.name`), tier, note: where(tier),
        cards: (GUIDE[tech as keyof typeof GUIDE] as { id: string; tier?: number }[]).filter((e) => !opts.examples || opts.examples.some((x) => x.tech === tech && x.id === e.id)).map((example) => {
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
                <p class="hive-guide-from" data-tier={from} data-rare={rare ? '' : undefined}>{where(from)} <span class="hive-pips" aria-hidden="true"><For each={[1, 2, 3, 4, 5]}>{(i) => <i classList={{ on: i <= from }} />}</For><Show when={rare}><Icon name="alert" class="hive-pips-sign" /></Show></span></p>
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

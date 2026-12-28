// What Hive's help holds, as topics of the shared help viewer (shared/HelpBook.tsx): how to play (the basics, the
// controls, a topic per clue) and the solving techniques, each technique's worked examples as cards with steps.
import { For, Show } from 'solid-js';
import { type HelpCard, type HelpGroup, HelpSwitch, type HelpTopic } from '../../shared/HelpBook';
import { Icon } from '../../shared/Icon';
import { clicksSwapped, leftHanded, setClicksSwapped, setLeftHanded, touchable, touchSwitch } from '../../shared/prefs';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { ControlScene } from './ControlScene';
import { GuideScene } from './GuideScene';
import { GUIDE, GUIDE_ALL, GUIDE_ORDER, GUIDE_RARE, GUIDE_TIER, guideLevel, guideSteps } from './guide-scenes.js';
import { CARDS, CONTROLS, SCENES, sceneLevel, tutorialSteps } from './tutorial-scenes.js';
import './help.css';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const on = () => true; // (the viewer builds only the card shown: its scene plays from the start)
const hand = () => (touchScreen() ? 'touch' : 'mouse');

/** What stands under a clue's steps: how to light such a number up, and what the small board does not show. */
const NOTES: Record<string, string[]> = {
  radius: ['lightIt'], line: ['lightIt'], hole: ['lightIt'], patch: ['lightIt'],
  together: ['sides'], apart: ['sides', 'apart'], lineRun: ['lineSides', 'lightIt'], oct: ['oct'], blocks: ['blocks'],
};
const note = (id: string) => t(id === 'lightIt' ? `note.lightIt.${hand()}` : `note.${id}`);

/** A scene told in steps (tutorial-scenes.js): a sentence for each, and the board that shows it. */
const sceneCard = (id: string): HelpCard => {
  const steps = tutorialSteps(id), pim = !!(SCENES[id as keyof typeof SCENES] as { pim?: boolean }).pim;
  return {
    scene: (step) => <GuideScene level={sceneLevel(id)} steps={steps} pim={pim} active={on} step={step} />,
    steps: steps.map((s) => t(s.key)),
    about: NOTES[id] && (() => <For each={NOTES[id]}>{(n) => <p>{note(n)}</p>}</For>),
  };
};

/** The topic of a clue: a card per scene of it. The basics' cards have names of their own. */
const clueTopic = (f: string): HelpTopic => ({
  id: f,
  label: f === 'basics' ? t('tut.basics') : t(`feat.${f}.title`),
  cards: (CARDS[f as keyof typeof CARDS] ?? []).map((id) => (f === 'basics' ? { ...sceneCard(id), title: t(`scene.${id}.title`) } : sceneCard(id))),
});

/** The page about a control: what to do, small print below. `short`: only what it takes to start. */
const controlCard = (id: string, short = false): HelpCard => ({
  title: t(`ctl.${id}.title`),
  scene: () => <ControlScene id={id} touch={touchScreen()} active={on} />,
  body: () => (
    <>
      <p>{t(`ctl.${id}.${hand()}${id === 'open' && !touchScreen() && clicksSwapped() ? '.swapped' : ''}`)}</p>
      <Show when={id === 'open' && !touchScreen() && touchable() && touchSwitch()}><p>{t('ctl.open.both')}</p></Show>
      <Show when={!short}>
        {id === 'open' && !touchScreen() ? (
          <>
            <p>{t('keys.or')}</p>
            <dl class="hive-keys">
              <dt><For each={['←', '↑', '↓', '→']}>{(k) => <kbd>{k}</kbd>}</For></dt><dd>{t('keys.choose')}</dd>
              <dt><kbd>H</kbd></dt><dd>{t('keys.honey')}</dd>
              <dt><kbd>E</kbd></dt><dd>{t('keys.empty')}</dd>
            </dl>
            <HelpSwitch label={t('swapClicks')} on={clicksSwapped()} onChange={setClicksSwapped} />
          </>
        ) : <p class="hive-help-more">{t(`ctl.${id}.more.${hand()}`)}</p>}
        {id === 'pause' && <p class="hive-help-more">{t('swiftHelp')}</p>}
        {/* a touch screen's buttons stand at the side of the board: which side, here (shared with the other games) */}
        {id === CONTROLS[CONTROLS.length - 1] && touchScreen() && (
          <HelpSwitch label={t('leftHanded')} on={leftHanded()} onChange={setLeftHanded} />
        )}
      </Show>
    </>
  ),
});

const controlsTopic = (): HelpTopic => ({ id: 'controls', label: t('tut.controls'), cards: CONTROLS.map((id) => controlCard(id)) });

/** Before the very first level: only what it takes to start, in three cards. All of it, and the rest, is in Help. */
const firstTopic = (): HelpTopic => {
  const [count, mistake] = clueTopic('basics').cards;
  return { id: 'basics', label: t('tut.basics'), cards: [count, controlCard('open', true), mistake] };
};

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
          const from = example.tier ?? tier, steps = guideSteps(tech, example);
          return {
            title: t(`guide.${tech}.${example.id}`),
            scene: (step: () => number) => <GuideScene level={guideLevel(example)} steps={steps} active={on} step={step} />,
            steps: steps.map((s) => t(s.key)),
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

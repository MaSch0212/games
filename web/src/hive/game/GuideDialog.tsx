// The strategy guide: for each solving technique, easiest first, a worked example per variation of it, each on a small
// board (GuideScene.tsx) and told in numbered steps that Next goes through, with a line on the technique and the
// difficulty whose levels first ask for it. Opened from the help and from a tip, then at the example of the tip's own
// variation; and by itself on the first level of a difficulty, then with only the techniques new to the player (`only`).
import { For, Show } from 'solid-js';
import { Carousel } from '../../shared/Carousel';
import { Icon } from '../../shared/Icon';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { Pips } from '../Stars';
import { GuideScene } from './GuideScene';
import { guideCards, guideSteps } from './guide-scenes.js';

/**
 * The line that says which kinds of clue a technique works with (none for the honey left: the sign is the clue).
 * Together and apart have their own: only numbers on cells and line clues can be marked.
 */
const ANY: Record<string, string | undefined> = {
  single: 'guide.any', run: 'guide.any.run', inside: 'guide.any', count: 'guide.any', overlap: 'guide.any', holds: 'guide.any', three: 'guide.any',
};

/**
 * start: the technique (core/tips.js TECHS) whose examples open first, variant: the one among them (tipVariant; the
 * technique's first unless given). only: the techniques to show (the guide's order kept), under the heading for
 * techniques new at `tier`.
 */
export function GuideDialog(props: { start?: string; variant?: string | null; only?: string[]; tier?: number; onClose: () => void }) {
  const cards = guideCards().filter((c) => !props.only || props.only.includes(c.tech));
  const exact = cards.findIndex((c) => c.tech === props.start && c.id === props.variant);
  const first = Math.max(0, exact >= 0 ? exact : cards.findIndex((c) => c.tech === props.start));
  return (
    <div class="overlay">
      <div class="dialog hive-help hive-guide">
        <h2>{props.only && props.tier ? t('guide.fresh', { tier: t('label.' + TIERS[props.tier - 1]) }) : t('guide.title')}</h2>
        <Carousel start={first} doneLabel={t('gotIt')} onDone={() => props.onClose()} onClose={() => props.onClose()} slides={cards.map((card) => {
          const steps = guideSteps(card.tech, card.example);
          return {
            section: t(`tech.${card.tech}.name`),
            steps: steps.length,
            body: (active: () => boolean, step: () => number) => (
              <>
                <GuideScene tech={card.tech} example={card.example} active={active} step={step} />
                <h3>{t(`guide.${card.tech}.${card.id}`)}</h3>
                <p class="hive-guide-from level-tier" data-tier={card.tier}>{t('guide.from', { tier: t('label.' + TIERS[card.tier - 1]) })} <span class="pips"><Pips tier={card.tier} /></span></p>
                <p class="hive-guide-intro">{t(`tech.${card.tech}.text`)}</p>
                {/* the examples mostly show numbers on cells: the technique is not theirs alone */}
                <Show when={ANY[card.tech]}>{(key) => <p class="hive-guide-any"><Icon name="info" /> {t(key())}</p>}</Show>
                {/* the steps lie on top of each other, so the card keeps the height of its longest one */}
                <div class="hive-guide-steps" aria-live="polite">
                  <For each={steps}>
                    {(s, k) => (
                      <p classList={{ on: k() === step() }} aria-hidden={k() === step() ? undefined : 'true'}>
                        <b>{t('guide.step', { n: k() + 1, m: steps.length })}</b> {t(s.key)}
                      </p>
                    )}
                  </For>
                </div>
              </>
            ),
          };
        })} />
      </div>
    </div>
  );
}

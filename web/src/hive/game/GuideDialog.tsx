// The strategy guide: one card per solving technique, easiest first, each played out on a small board as a tip shows
// it (GuideScene.tsx) with a few lines about it and the difficulty whose levels first ask for it. Opened from the help
// and from a tip, then at the tip's technique; and by itself on the first level of a difficulty, then with only the
// techniques new to the player (`only`).
import { Carousel } from '../../shared/Carousel';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { Pips } from '../Stars';
import { GuideScene } from './GuideScene';
import { GUIDE_ORDER, GUIDE_TIER, guideCard } from './guide-scenes.js';

/**
 * start: the technique (core/tips.js TECHS) whose card opens first. only: the cards to show (the guide's order kept),
 * under the heading for techniques new at `tier`.
 */
export function GuideDialog(props: { start?: string; only?: string[]; tier?: number; onClose: () => void }) {
  const cards = props.only ? GUIDE_ORDER.filter((id) => props.only!.includes(id)) : GUIDE_ORDER;
  const first = props.start ? Math.max(0, cards.indexOf(guideCard(props.start) ?? '')) : 0;
  return (
    <div class="overlay">
      <div class="dialog hive-help hive-guide">
        <h2>{props.only && props.tier ? t('guide.fresh', { tier: t('label.' + TIERS[props.tier - 1]) }) : t('guide.title')}</h2>
        <Carousel start={first} doneLabel={t('gotIt')} onDone={() => props.onClose()} onClose={() => props.onClose()} slides={cards.map((id) => {
          const tier = GUIDE_TIER[id as keyof typeof GUIDE_TIER];
          return {
            section: t(`tech.${id}.name`),
            body: (active: () => boolean) => (
              <>
                <GuideScene id={id} active={active} />
                <p class="hive-guide-from level-tier" data-tier={tier}>{t('guide.from', { tier: t('label.' + TIERS[tier - 1]) })} <span class="pips"><Pips tier={tier} /></span></p>
                <p>{t(`tech.${id}.text`)}</p>
              </>
            ),
          };
        })} />
      </div>
    </div>
  );
}

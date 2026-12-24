// Crates in the shared overview (shared/hub/game.ts).
import type { HubGame } from '../../shared/hub/game';
import { kept } from '../../shared/play/kept';
import { HolidayCard } from '../../shared/hub/Holidays';
import { TutorialDialog } from '../game/TutorialDialog';
import { RULES } from '../game/TutorialScene';
import { levelPicture } from '../editor/pictures';
import { missing } from '../state/filters';
import { t, tr } from '../i18n';
import { refreshDaily, streak, todaysDaily } from '../state/daily';
import { controlsTutorial } from '../state/prefs';
import { save } from '../state/save';
import { testing } from '../state/testing';
import { challenges } from './challenges';
import { today } from './daily';
import { endless } from './endless';
import { holidays } from './holidays';
import { levels } from './levels';
import { workshop } from './workshop';
import { YearReview } from './YearReview';

const play = kept('crates');

export const crates: HubGame = {
  id: 'crates', title: 'Crates', path: '/crates',
  badges: { first: t('flawless'), second: t('optimal'), notFirst: t('hubNotFlawless'), whyFirst: t('hubWhyFlawless'), notSecond: t('hubNotOptimal'), whySecond: t('hubWhyOptimal'), whyStars: t('hubWhyStars'), goSecond: t('hubGoOptimal') },
  done: save.isDone,
  result: (l) => (save.isDone(l) ? { stars: save.starsOf(l), tip: save.assisted(l.id), first: save.flawless(l.id), second: save.optimal(l.id) } : null),
  tier: (l) => ({ tier: l.tier, name: tr('label.', l.label) }),
  inPlay: (l) => play.has(l.id),
  picture: (l) => levelPicture(l.rows, 300, 220),
  missing,
  levels,
  season: () => <><HolidayCard game={crates} holidays={holidays} /><YearReview /></>,
  today: () => { const date = today(), l = todaysDaily(date); return l && { waiting: !save.isDone(l), solved: save.isDone(l), days: streak(save.onTime, date) }; },
  refresh: () => void refreshDaily(),
  challenges, endless, workshop,
  // the basics, every feature met so far (in testing mode, all of them) and the controls
  help: (close) => <TutorialDialog features={['basic', ...Object.keys(RULES).filter((f) => f !== 'basic' && (testing() || save.seen(f))), controlsTutorial()]} review onClose={close} />,
};

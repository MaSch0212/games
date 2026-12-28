// Marbles in the shared overview (shared/hub/game.ts).
import { testing } from '../../crates/state/testing';
import { now } from '../../shared/holiday';
import type { HubGame } from '../../shared/hub/game';
import { HolidayCard } from '../../shared/hub/Holidays';
import { kept } from '../../shared/play/kept';
import { FEATURES } from '../core/features.js';
import { HelpDialog } from '../game/HelpDialog';
import { levelPicture } from '../game/level-picture';
import { t, tr } from '../i18n';
import { LEVELS } from '../levels';
import { localToday, refreshDaily, streak, todaysDaily } from '../state/daily';
import { missing } from '../state/filters';
import { save } from '../state/save';
import { challenges } from './challenges';
import { endless } from './endless';
import { holidays } from './holidays';
import { workshop } from './workshop';

const play = kept('marbles');
/** Where the chapters that teach the extras end: the first level that mixes them all (core/campaign.js). */
const INTRO = LEVELS.findIndex((l) => l.chapter === 'mixed');

export const marbles: HubGame = {
  id: 'marbles', title: t('title'), mark: t('beta'), path: '/marbles',
  badges: { first: t('flawless'), second: t('optimal'), notFirst: t('hubNotFlawless'), whyFirst: t('hubWhyFlawless'), notSecond: t('hubNotOptimal'), whySecond: t('hubWhyOptimal'), goSecond: t('hubGoOptimal') },
  done: save.isDone,
  result: (l) => (save.isDone(l) ? { stars: save.starsOf(l), tip: save.assisted(l.id), first: save.flawless(l.id), second: save.optimal(l.id) } : null),
  tier: (l) => ({ tier: l.tier, name: tr('label.', l.label) }),
  inPlay: (l) => play.has(l.id),
  picture: (l) => levelPicture(l, 280),
  missing,
  levels: () => ({
    list: () => LEVELS, state: () => 'ok', retry: () => {}, playable: (i) => testing() || save.isPlayable(LEVELS, i), next: () => save.nextUp(LEVELS),
    lesson: { is: (l) => !!l.teach, text: t('lesson') },
    intro: INTRO > 0 ? { until: INTRO, text: t('lessonsEnd') } : undefined,
  }),
  season: () => <HolidayCard game={marbles} holidays={holidays} />,
  today: () => { const today = localToday(now()), l = todaysDaily(today); return l && { waiting: !save.isDone(l), solved: save.isDone(l), days: streak(save.onTime, today) }; },
  refresh: () => void refreshDaily(),
  challenges, endless, workshop,
  // the basics and every extra: Endless and the editor offer them all from the start
  help: (close) => <HelpDialog basics feats={FEATURES} met={(f) => testing() || save.seen(f)} review onClose={close} />,
};

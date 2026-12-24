// Hive in the shared overview (shared/hub/game.ts).
import { testing } from '../../crates/state/testing';
import { now } from '../../shared/holiday';
import type { HubGame } from '../../shared/hub/game';
import { HolidayCard } from '../../shared/hub/Holidays';
import { parse } from '../core/rules.js';
import { combPicture } from '../editor/picture';
import { GUIDE_ALL, taughtTechs } from '../game/guide-scenes.js';
import { HelpDialog } from '../game/HelpDialog';
import { t } from '../i18n';
import { LEVELS, type HiveLevel } from '../levels';
import { localToday, refreshDaily, streak, todaysDaily } from '../state/daily';
import { missing } from '../state/filters';
import { progress } from '../state/progress';
import { save } from '../state/save';
import { challenges } from './challenges';
import { endless } from './endless';
import { holidays } from './holidays';
import { workshop } from './workshop';

/** The help's pages after the basics, in the campaign's order: each clue, and the other combs where they come in. */
const HELP_FEATURES = ['radius', 'line', 'together', 'oct', 'apart', 'hidden', 'blocks', 'lineRun', 'hole', 'patch'];
/** Where the campaign's introduction ends: the main part's first level (core/campaign.js). */
const INTRO = LEVELS.findIndex((l) => l.chapter === 'main');

/** The comb as it starts, or with the cells opened so far (a capital letter is an open cell). */
function asLeft(l: HiveLevel): HiveLevel {
  const kept = progress.inProgress(l.id) ? progress.load(l) : null;
  if (!kept) return l;
  const rows = l.rows.map((row) => [...row]);
  parse(l).pos.forEach(([x, y]: [number, number], c: number) => { if (kept.open[c]) rows[y][x] = rows[y][x].toUpperCase(); });
  return { ...l, rows: rows.map((row) => row.join('')) };
}

export const hive: HubGame = {
  id: 'hive', title: t('title'), mark: t('beta'), path: '/hive',
  badges: { first: t('flawless'), second: t('swift'), notFirst: t('notFlawless'), whyFirst: t('whyFlawless'), notSecond: t('notSwift'), whySecond: t('whySwift'), goSecond: t('goSwift') },
  done: save.isDone,
  result: (l) => (save.isDone(l) ? { stars: save.starsOf(l), tip: save.assisted(l.id), first: save.flawless(l.id), second: save.swift(l.id) } : null),
  tier: (l) => ({ tier: l.tier, name: t('label.' + l.label), mark: l.unfair ? 'unfair' : l.extreme ? 'extreme' : undefined }),
  inPlay: (l) => progress.inProgress(l.id),
  picture: (l) => combPicture(asLeft(l), 260),
  missing,
  levels: () => ({
    list: () => LEVELS, state: () => 'ok', retry: () => {}, playable: (i) => testing() || save.isPlayable(LEVELS, i), next: () => save.nextUp(LEVELS),
    lesson: { is: (l) => !!(l.teach || l.lesson), text: t('lesson') },
    intro: INTRO > 0 ? { until: INTRO, text: t('lessonsEnd') } : undefined,
  }),
  season: () => <HolidayCard game={hive} holidays={holidays} />,
  today: () => { const today = localToday(now()), l = todaysDaily(today); return l && { waiting: !save.isDone(l), solved: save.isDone(l), days: streak(save.onTime, today) }; },
  refresh: () => void refreshDaily(),
  challenges, endless, workshop,
  help: (close) => <HelpDialog basics feats={HELP_FEATURES.filter((f) => testing() || save.seen(f))} taught={testing() ? [...GUIDE_ALL] : taughtTechs((key: string) => save.seen(key))} review onClose={close} />,
};

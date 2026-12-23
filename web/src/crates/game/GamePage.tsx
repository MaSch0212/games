// The game: a campaign level by number, a generated endless level, a level of the player's own, a level another
// player shared, a daily challenge or a holiday level. A link to a level of the former AI lab leads to that level in the campaign.
import { useLocation, useNavigate, useParams } from '@solidjs/router';
import { now } from '../../shared/holiday';
import { asked, Gone, PlayLoad } from '../../shared/play/PlayLoad';
import { usePageClass } from '../../shared/page';
import { titleDate } from '../dates';
import { t, tr } from '../i18n';
import { dailyDef, dailyState, findDaily, localToday } from '../state/daily';
import { findHolidayLevel, holidayDef, holidayState, isOpen, nextHolidayLevel } from '../state/holiday-levels';
import { endless } from '../state/endless';
import { mine, ownPlay } from '../state/mine';
import { findShared, sharedDef, sharedState } from '../state/shared';
import { loadCampaign } from '../state/levels';
import { save } from '../state/save';
import { testing } from '../state/testing';
import type { LevelDef } from '../state/types';
import { backOf, Game, type GameLevel } from './Game';

export function GamePage() {
  usePageClass('game', 'Crates');
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const redirect = (to: string) => { queueMicrotask(() => navigate(to, { replace: true })); return null; };

  // Resolved once per address: winning must not reload the level (it changes what is unlocked).
  const load = async (path: string): Promise<GameLevel | null> => {
    const [, , kind] = path.split('/');
    if (kind === 'endless') {
      const def = endless.find(params.id!) as LevelDef | null;
      return def ? { mode: 'endless', def } : redirect('/crates#endless');
    }
    if (kind === 'mine') {
      const own = mine.find(params.id!);
      const play = own && ownPlay(own);
      return play ? { mode: 'mine', ...play } : redirect(own ? `/crates/editor/${own.id}` : '/crates#workshop');
    }
    if (kind === 'shared') {
      const found = await asked(findShared(params.id!), sharedState);
      if (!found) throw new Gone(); // its player took it back
      return { mode: 'shared', def: sharedDef(found), author: found.author };
    }
    if (kind === 'daily') {
      // a day that has not begun here yet is not played early
      const found = params.date! <= localToday() ? await asked(findDaily(params.date!), dailyState) : null;
      return found ? { mode: 'daily', def: dailyDef(found), date: found.date } : redirect('/crates#daily');
    }
    if (kind === 'holiday') {
      // each level from its day on (an Advent door from its date), by this device's date, like a daily challenge
      const today = localToday(now());
      const found = await asked(findHolidayLevel(params.id!), holidayState);
      if (!found || (!isOpen(found, today) && !testing())) return redirect('/crates');
      const next = nextHolidayLevel(found, today);
      const holiday = tr('holiday.', found.holiday);
      const name = found.holiday === 'christmas' ? t('holidayDoorNo', { holiday, year: found.year, n: found.n }) : t('holidayNo', { holiday, year: found.year, n: found.n });
      // while the holiday is on its levels are on the Levels tab, afterwards on Challenges, Holidays
      return { mode: 'holiday', def: { ...holidayDef(found), name }, next: next?.id, past: found.to < today };
    }
    if (kind === 'lab') {
      const index = (await loadCampaign()).findIndex((l) => l.id === params.id);
      return redirect(index >= 0 ? `/crates/level/${index + 1}` : '/crates');
    }
    const list = await loadCampaign();
    const wanted = Number(params.n);
    const index = Number.isInteger(wanted) && wanted >= 1 && wanted <= list.length && (testing() || save.isPlayable(list, wanted - 1)) ? wanted - 1 : save.nextUp(list);
    if (String(index + 1) !== params.n) return redirect(`/crates/level/${index + 1}${location.search}`); // the filter stays
    return { mode: 'campaign', def: list[index], list, index };
  };

  // what the address says of the level, before it is there
  const kind = () => location.pathname.split('/')[2];
  const known = () => (kind() === 'level' ? { kind: t('level'), name: params.n! } : kind() === 'daily' ? { kind: t('tabDaily'), name: titleDate(params.date!, { day: 'numeric', month: 'short' }) } : undefined);
  const back = () => backOf(kind() === 'shared' || kind() === 'mine' ? 'shared' : kind() === 'daily' ? 'daily' : kind() === 'endless' ? 'endless' : 'campaign');
  return (
    <PlayLoad of={location.pathname} load={load} level={known()} back={back()} others={kind() === 'shared' ? back() : undefined} game="crates">
      {(l) => <Game level={l} />}
    </PlayLoad>
  );
}

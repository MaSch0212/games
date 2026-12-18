// The game: a campaign level by number, a generated endless level, a level of the player's own, a level another
// player shared, a daily challenge or a holiday level. A link to a level of the former AI lab leads to that level in the campaign.
import { useLocation, useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { usePageClass } from '../../shared/page';
import { t, tr } from '../i18n';
import { dailyDef, findDaily, localToday } from '../state/daily';
import { findHolidayLevel, holidayDef, isOpen, nextHolidayLevel } from '../state/holiday-levels';
import { endless } from '../state/endless';
import { mine, ownPlay } from '../state/mine';
import { findShared, sharedDef } from '../state/shared';
import { loadCampaign } from '../state/levels';
import { save } from '../state/save';
import { testing } from '../state/testing';
import type { LevelDef } from '../state/types';
import { Game, GameHeader, type GameLevel } from './Game';

export function GamePage() {
  usePageClass('game', 'Sokoban');
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const redirect = (to: string) => { queueMicrotask(() => navigate(to, { replace: true })); return null; };

  // Resolved once per address: winning must not reload the level (it changes what is unlocked).
  const [level] = createResource(() => location.pathname, async (path): Promise<GameLevel | null> => {
    const [, , kind] = path.split('/');
    if (kind === 'endless') {
      const def = endless.find(params.id!) as LevelDef | null;
      return def ? { mode: 'endless', def } : redirect('/sokoban#endless');
    }
    if (kind === 'mine') {
      const own = mine.find(params.id!);
      const play = own && ownPlay(own);
      return play ? { mode: 'mine', ...play } : redirect(own ? `/sokoban/editor/${own.id}` : '/sokoban#workshop');
    }
    if (kind === 'shared') {
      const found = await findShared(params.id!);
      return found ? { mode: 'shared', def: sharedDef(found), author: found.author } : redirect('/sokoban#workshop');
    }
    if (kind === 'daily') {
      // a day that has not begun here yet is not played early
      const found = params.date! <= localToday() ? await findDaily(params.date!) : null;
      return found ? { mode: 'daily', def: dailyDef(found), date: found.date } : redirect('/sokoban#daily');
    }
    if (kind === 'holiday') {
      // each level from its day on (an Advent door from its date), by this device's date, like a daily challenge
      const today = localToday(now());
      const found = await findHolidayLevel(params.id!);
      if (!found || (!isOpen(found, today) && !testing())) return redirect('/sokoban');
      const next = nextHolidayLevel(found, today);
      const holiday = tr('holiday.', found.holiday);
      const name = found.holiday === 'christmas' ? t('holidayDoorNo', { holiday, year: found.year, n: found.n }) : t('holidayNo', { holiday, year: found.year, n: found.n });
      // while the holiday is on its levels are on the Levels tab, afterwards on Challenges, Holidays
      return { mode: 'holiday', def: { ...holidayDef(found), name }, next: next?.id, past: found.to < today };
    }
    if (kind === 'lab') {
      const index = (await loadCampaign()).findIndex((l) => l.id === params.id);
      return redirect(index >= 0 ? `/sokoban/level/${index + 1}` : '/sokoban');
    }
    const list = await loadCampaign();
    const wanted = Number(params.n);
    const index = Number.isInteger(wanted) && wanted >= 1 && wanted <= list.length && (testing() || save.isPlayable(list, wanted - 1)) ? wanted - 1 : save.nextUp(list);
    if (String(index + 1) !== params.n) return redirect(`/sokoban/level/${index + 1}${location.search}`); // the filter stays
    return { mode: 'campaign', def: list[index], list, index };
  });

  // the installed app has no browser buttons, so the error needs its own way out
  const failed = () => (
    <>
      <GameHeader mode={/\/(mine|shared)\//.test(location.pathname) ? 'shared' : /\/daily\//.test(location.pathname) ? 'daily' : 'campaign'} />
      <div id="stage">{t('loadError', { msg: (level.error as Error).message })}</div>
    </>
  );

  return (
    <Show when={!level.error} fallback={failed()}>
      <Show when={!level.loading && level()} keyed>{(l) => <Game level={l} />}</Show>
    </Show>
  );
}

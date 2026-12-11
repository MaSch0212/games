// The game: a campaign level by number, a generated endless level, an AI lab level, a level of the player's own or a
// level another player shared.
import { useLocation, useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { t } from '../i18n';
import { endless } from '../state/endless';
import { mine, ownPlay } from '../state/mine';
import { findShared, sharedDef } from '../state/shared';
import { loadCampaign, loadLab } from '../state/levels';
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
    if (kind === 'lab') {
      const list = (await loadLab()).sets.flatMap((s) => s.levels).filter((l) => !l.broken);
      return { mode: 'lab', def: list.find((l) => l.id === params.id) ?? list[0], list };
    }
    const list = await loadCampaign();
    const wanted = Number(params.n);
    const index = Number.isInteger(wanted) && wanted >= 1 && wanted <= list.length && (testing() || save.isPlayable(list, wanted - 1)) ? wanted - 1 : save.nextUp(list);
    if (String(index + 1) !== params.n) return redirect(`/sokoban/level/${index + 1}`);
    return { mode: 'campaign', def: list[index], list, index };
  });

  // the installed app has no browser buttons, so the error needs its own way out
  const failed = () => (
    <>
      <GameHeader mode={location.pathname.includes('/lab/') ? 'lab' : /\/(mine|shared)\//.test(location.pathname) ? 'shared' : 'campaign'} />
      <div id="stage">{t('loadError', { msg: (level.error as Error).message })}</div>
    </>
  );

  return (
    <Show when={!level.error} fallback={failed()}>
      <Show when={!level.loading && level()} keyed>{(l) => <Game level={l} />}</Show>
    </Show>
  );
}

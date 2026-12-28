// A campaign level by number. A level that is not open yet leads to the next one to play.
import { useNavigate, useParams } from '@solidjs/router';
import { useNext } from '../../shared/back';
import { createMemo, Show } from 'solid-js';
import { filterIn, filterQuery, type FilterMode } from '../../shared/LevelFilters';
import { usePageClass } from '../../shared/page';
import { missing } from '../state/filters';
import { testing } from '../../crates/state/testing';
import { t } from '../i18n';
import { LEVELS } from '../levels';
import { save } from '../state/save';
import { Game } from './Game';

/**
 * The level after level i: the next one, or opened from a filtered overview (?filter=…) the next solved one that
 * passes the filter (asked again at the click: winning may have opened it); -1 for none.
 */
function nextIndex(i: number, filter = filterIn(location.search)) {
  if (filter === 'all') return i + 1 < LEVELS.length ? i + 1 : -1;
  return LEVELS.findIndex((l, k) => k > i && save.isDone(l) && missing(filter, l));
}

/** The address of that level; for none, the overview's. */
const after = (i: number, filter: FilterMode) => { const k = nextIndex(i, filter); return k >= 0 ? `/marbles/level/${k + 1}${filterQuery(filter)}` : `/marbles${filterQuery(filter)}`; };

export function GamePage() {
  const filter = filterIn(location.search);
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate(), toNext = useNext();
  const index = createMemo(() => {
    const n = Number(params.n);
    const i = Number.isInteger(n) && n >= 1 && n <= LEVELS.length && (testing() || save.isPlayable(LEVELS, n - 1)) ? n - 1 : save.nextUp(LEVELS);
    if (String(i + 1) !== params.n) queueMicrotask(() => navigate(`/marbles/level/${i + 1}${filterQuery()}`, { replace: true })); // the filter stays
    return i;
  });
  return (
    <Show when={{ i: index() }} keyed>
      {({ i }) => (
        <Game def={LEVELS[i]} kind={t('level')} num={String(i + 1)} campaign
          nextHref={() => after(i, filter)} onNext={i < LEVELS.length - 1 ? () => { const to = after(i, filter); if (to.startsWith('/marbles/level/')) toNext(to); else navigate(to); } : undefined} />
      )}
    </Show>
  );
}

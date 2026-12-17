// A campaign level by number. A level that is not open yet leads to the next one to play.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { testing } from '../../sokoban/state/testing';
import { t } from '../i18n';
import { LEVELS } from '../levels';
import { save } from '../state/save';
import { Game } from './Game';

export function GamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const index = createMemo(() => {
    const n = Number(params.n);
    const i = Number.isInteger(n) && n >= 1 && n <= LEVELS.length && (testing() || save.isPlayable(LEVELS, n - 1)) ? n - 1 : save.nextUp(LEVELS);
    if (String(i + 1) !== params.n) queueMicrotask(() => navigate(`/bubbles/level/${i + 1}`, { replace: true }));
    return i;
  });
  return (
    <Show when={{ i: index() }} keyed>
      {({ i }) => (
        <Game def={LEVELS[i]} kind={t('level')} num={`${i + 1} / ${LEVELS.length}`}
          onNext={i < LEVELS.length - 1 ? () => navigate(`/bubbles/level/${i + 2}`) : undefined} />
      )}
    </Show>
  );
}

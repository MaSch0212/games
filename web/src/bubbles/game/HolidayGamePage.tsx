// A holiday level by its id. One whose day has not come yet (or that is unknown) leads back to the levels.
import { useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { usePageClass } from '../../shared/page';
import { localToday } from '../../sokoban/state/daily';
import { testing } from '../../sokoban/state/testing';
import { t } from '../i18n';
import { isOpen, loadHolidays, nextHolidayLevel } from '../state/holiday-levels';
import { Game } from './Game';

export function HolidayGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const today = () => localToday(now());
  const [level] = createResource(() => params.id, async (id) => {
    const l = (await loadHolidays()).find((x) => x.id === id);
    if (!l || !(isOpen(l, today()) || testing())) { queueMicrotask(() => navigate('/bubbles', { replace: true })); return null; }
    return l;
  });
  return (
    <Show when={level()} keyed>
      {(l) => {
        const next = nextHolidayLevel(l, testing() ? '9999-12-31' : today());
        return (
          <Game def={l} kind={`${t('holiday.' + l.holiday)} ${l.year}`} num={`${l.n} / ${l.holiday === 'valentine' || l.holiday === 'aprilfools' ? 4 : 24}`}
            onNext={next ? () => navigate(`/bubbles/holiday/${next.id}`) : undefined} />
        );
      }}
    </Show>
  );
}

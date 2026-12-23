// A daily challenge by its date. One whose day has not come yet (or that the server does not have) leads back to the
// challenges.
import { useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { usePageClass } from '../../shared/page';
import { formatDate, titleDate } from '../../crates/dates';
import { testing } from '../../crates/state/testing';
import { t } from '../i18n';
import { findDaily, localToday } from '../state/daily';
import { Game } from './Game';

export function DailyGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const [level] = createResource(() => params.date, async (date) => {
    const l = await findDaily(date);
    if (!l || !(l.date <= localToday(now()) || testing())) { queueMicrotask(() => navigate('/bubbles#daily', { replace: true })); return null; }
    return l;
  });
  return (
    <Show when={level()} keyed>
      {(l) => (
        <Game def={l} kind={t('dailyKind')} num={titleDate(l.date, { day: 'numeric', month: 'short' })} full={formatDate(l.date, { day: 'numeric', month: 'long', year: 'numeric' })} daily={l.date}
          back={{ href: '/bubbles#daily', label: t('tabChallenges') }} />
      )}
    </Show>
  );
}

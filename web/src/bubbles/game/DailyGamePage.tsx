// A daily challenge by its date. One whose day has not come yet (or that the server does not have) leads back to the
// challenges.
import { useNavigate, useParams } from '@solidjs/router';
import { now } from '../../shared/holiday';
import { asked, PlayLoad } from '../../shared/play/PlayLoad';
import { usePageClass } from '../../shared/page';
import { formatDate, titleDate } from '../../crates/dates';
import { testing } from '../../crates/state/testing';
import { t } from '../i18n';
import { dailyState, findDaily, localToday } from '../state/daily';
import { Game } from './Game';

const back = () => ({ href: '/bubbles#daily', label: t('tabChallenges') });

export function DailyGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const load = async (date: string) => {
    const l = await asked(findDaily(date), dailyState);
    if (!l || !(l.date <= localToday(now()) || testing())) { queueMicrotask(() => navigate('/bubbles#daily', { replace: true })); return null; }
    return l;
  };
  return (
    <PlayLoad of={params.date!} load={load} back={back()} level={{ kind: t('dailyKind'), name: titleDate(params.date!, { day: 'numeric', month: 'short' }) }} game="bubbles">
      {(l) => (
        <Game def={l} kind={t('dailyKind')} num={titleDate(l.date, { day: 'numeric', month: 'short' })} full={formatDate(l.date, { day: 'numeric', month: 'long', year: 'numeric' })} daily={l.date}
          back={back()} />
      )}
    </PlayLoad>
  );
}

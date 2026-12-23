// A holiday level by its id. One whose day has not come yet (or that is unknown) leads back to the levels.
import { useNavigate, useParams } from '@solidjs/router';
import { now } from '../../shared/holiday';
import { asked, PlayLoad } from '../../shared/play/PlayLoad';
import { usePageClass } from '../../shared/page';
import { localToday } from '../../crates/state/daily';
import { testing } from '../../crates/state/testing';
import { t } from '../i18n';
import { findHolidayLevel, holidayState, isOpen, nextHolidayLevel } from '../state/holiday-levels';
import { Game } from './Game';

export function HolidayGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const today = () => localToday(now());
  const load = async (id: string) => {
    const l = await asked(findHolidayLevel(id), holidayState);
    if (!l || !(isOpen(l, today()) || testing())) { queueMicrotask(() => navigate('/bubbles', { replace: true })); return null; }
    return l;
  };
  return (
    <PlayLoad of={params.id!} load={load} back={{ href: '/bubbles', label: t('tabLevels') }} game="bubbles">
      {(l) => {
        const next = nextHolidayLevel(l, testing() ? '9999-12-31' : today());
        return (
          <Game def={l} kind={t('holiday.' + l.holiday)} num={String(l.n)} by={String(l.year)}
            onNext={next ? () => navigate(`/bubbles/holiday/${next.id}`) : undefined} />
        );
      }}
    </PlayLoad>
  );
}

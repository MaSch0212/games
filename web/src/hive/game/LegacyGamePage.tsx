// A legacy level by its id (state/legacy.ts): of the old campaign, or an old daily or holiday level. Every one is
// open. An id nothing is known under leads back to the Legacy view.
import { useNavigate, useParams } from '@solidjs/router';
import { useNext } from '../../shared/back';
import { PlayLoad } from '../../shared/play/PlayLoad';
import { usePageClass } from '../../shared/page';
import { titleDate } from '../../crates/dates';
import { t } from '../i18n';
import { findLegacy, legacyListOf, type LegacyLevel } from '../state/legacy';
import { Game } from './Game';

const kindOf = (l: LegacyLevel) =>
  l.group === 'campaign' ? t('level') : l.group === 'daily' ? t('dailyKind') : t('holiday.' + l.holiday);

export function LegacyGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate(), toNext = useNext();
  const load = async (id: string) => {
    const l = await findLegacy(id);
    if (!l) queueMicrotask(() => navigate('/hive#legacy', { replace: true }));
    return l;
  };
  return (
    <PlayLoad of={params.id!} load={load} back={{ href: '/hive#legacy', label: t('tabChallenges') }} game="hive">
      {(l) => {
        const list = legacyListOf(l), next = list[list.findIndex((x) => x.id === l.id) + 1];
        return (
          <Game def={l} kind={kindOf(l)} num={l.group === 'daily' ? titleDate(l.date!, { day: 'numeric', month: 'short' }) : String(l.no)}
            by={[t('legacyKind'), l.group === 'daily' ? l.date!.slice(0, 4) : l.group === 'campaign' ? '' : l.year].filter(Boolean).join(' ')}
            back={{ href: '/hive#legacy', label: t('tabChallenges') }} onNext={next ? () => toNext(`/hive/legacy/${next.id}`) : undefined} />
        );
      }}
    </PlayLoad>
  );
}

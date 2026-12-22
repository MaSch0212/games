// A legacy level by its id (state/legacy.ts): of the old campaign, or an old daily or holiday level. Every one is
// open. An id nothing is known under leads back to the Legacy view.
import { useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { titleDate } from '../../crates/dates';
import { t } from '../i18n';
import { findLegacy, legacyListOf, type LegacyLevel } from '../state/legacy';
import { Game } from './Game';

const kindOf = (l: LegacyLevel) =>
  l.group === 'campaign' ? t('legacyKind') : `${t('legacyKind')} · ${l.group === 'daily' ? t('dailyKind') : `${t('holiday.' + l.holiday)} ${l.year}`}`;

export function LegacyGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const [level] = createResource(() => params.id, async (id) => {
    const l = await findLegacy(id);
    if (!l) queueMicrotask(() => navigate('/hive#legacy', { replace: true }));
    return l;
  });
  return (
    <Show when={level()} keyed>
      {(l) => {
        const list = legacyListOf(l), next = list[list.findIndex((x) => x.id === l.id) + 1];
        return (
          <Game def={l} kind={kindOf(l)} num={l.group === 'daily' ? titleDate(l.date!, { day: 'numeric', month: 'short' }) : `${l.no} / ${list.length}`}
            back={{ href: '/hive#legacy', label: t('tabChallenges') }} onNext={next ? () => navigate(`/hive/legacy/${next.id}`) : undefined} />
        );
      }}
    </Show>
  );
}

// Dev only (App.tsx routes it when import.meta.env.DEV): the sample levels of the new tilings, made by
// tools/hive/tiling-samples.mjs, to try octagons and blocks in the real game before their generator is built.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { TIERS } from '../core/classify.js';
import { Game } from '../game/Game';
import { t } from '../i18n';
import type { HiveLevel } from '../levels';
import samples from './tiling-samples.json';

export default function TryPage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const n = () => Number(params.n);
  const def = createMemo(() => { const l = samples[n() - 1]; return l ? ({ ...l, label: TIERS[l.tier - 1] } as unknown as HiveLevel) : null; });
  return (
    <Show when={def()} keyed fallback={<>{queueMicrotask(() => navigate('/hive', { replace: true }))}</>}>
      {(d) => (
        <Game def={d} kind={d.tiling === 'oct' ? 'Octagons' : 'Blocks'} num={`${n()} / ${samples.length}`} back={{ href: '/hive', label: 'Hive' }}
          onNext={() => navigate(`/hive/try/${(n() % samples.length) + 1}`)} nextLabel="Next sample" />
      )}
    </Show>
  );
}

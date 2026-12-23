// The campaign for the overview's Levels tab; it comes from the server (state/levels.ts), a copy is kept on the device.
import { createResource } from 'solid-js';
import type { CampaignLevels } from '../../shared/hub/game';
import { catalogVersion, loadCampaign } from '../state/levels';
import { save } from '../state/save';
import { testing } from '../state/testing';

export function levels(): CampaignLevels {
  const [all, { refetch }] = createResource(() => catalogVersion() || 'first', loadCampaign);
  const list = () => (all.state === 'ready' || all.state === 'refreshing' ? all.latest ?? [] : []);
  return {
    list,
    state: () => (list().length ? 'ok' : all.loading || all.state === 'unresolved' ? 'loading' : 'failed'),
    retry: () => void refetch(),
    playable: (i) => testing() || save.isPlayable(list(), i),
    next: () => save.nextUp(list()),
  };
}

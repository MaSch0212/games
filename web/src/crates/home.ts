// Crates on the home page (home/game.ts). Its campaign comes from the server or the copy on the device.
import { createResource, createRoot } from 'solid-js';
import { gameHome } from '../home/game';
import { missing } from './state/filters';
import { tr } from './i18n';
import { refreshDaily, streak, todaysDaily } from './state/daily';
import { catalogVersion, loadCampaign } from './state/levels';
import { save } from './state/save';

const [levels, { refetch }] = createRoot(() => createResource(catalogVersion, loadCampaign));

export default gameHome({
  path: '/crates',
  levels: () => (levels.state === 'ready' || levels.state === 'refreshing' ? levels.latest : []),
  ready: () => levels.state !== 'pending',
  load: () => { if (levels.error) void refetch(); }, // it did not load the last time
  save, missing,
  daily: { refresh: refreshDaily, of: todaysDaily, streak, tier: (l) => tr('label.', l.label) },
});

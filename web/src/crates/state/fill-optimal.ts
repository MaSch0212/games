// Once per device: the Optimal badge for results from before 1.0.1, which did not store it (see save.fillOptimal).
import { endless } from './endless';
import { loadCampaign } from './levels';
import { mine, playable } from './mine';
import { save } from './save';
import { sharedLevels } from './shared';
import type { LevelDef } from './types';

export async function fillOptimal(): Promise<void> {
  if (save.optimalFilled()) return;
  let campaign: LevelDef[];
  try { campaign = await loadCampaign(); } catch { return; } // no levels yet: tried again at the next start
  const own = mine.list().map(playable).filter((d): d is LevelDef => d != null);
  save.fillOptimal([...campaign, ...endless.page(0, endless.count()), ...own, ...sharedLevels()]);
}

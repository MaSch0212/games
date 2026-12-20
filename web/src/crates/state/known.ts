// Whether a layout is one of the levels the game hands out: a campaign level, an endless level of this device or a
// level another player shared. Copies made in the editor before copies were marked (MyLevel.copied) are found this
// way, as long as they still have the layout they were copied with.
import { endless } from './endless';
import { loadCampaign } from './levels';
import { mine } from './mine';
import { sharedLevels } from './shared';

const key = (rows: string[]) => rows.join('\n');

export async function isKnownLayout(rows: string[]): Promise<boolean> {
  const k = key(rows);
  if (endless.page(0, endless.count()).some((l) => key(l.rows) === k)) return true;
  if (sharedLevels().some((l) => !mine.owns(l.id) && key(l.rows) === k)) return true;
  try {
    return (await loadCampaign()).some((l) => key(l.rows) === k);
  } catch {
    return false; // offline without a stored catalog
  }
}

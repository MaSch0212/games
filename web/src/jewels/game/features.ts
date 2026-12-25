// What the help has to explain for a level, in the order the campaign brings it.
import { CHAPTERS } from '../core/campaign.js';
import type { JewelLevel } from '../levels';

/** Everything the help knows beside the basics. */
export const HELP_FEATURES = ['specials', ...CHAPTERS.filter((c) => c !== 'basics')];
/** A puzzle makes no special jewels. */
export const featuresOf = (l: Pick<JewelLevel, 'features' | 'goals'>) => [...(l.goals.clear ? [] : ['specials']), ...l.features];

// Starts the achievements: registers every game's, checks them whenever the progress behind them changes, and syncs.
import { createEffect, createRoot, on } from 'solid-js';
import { sync } from '../shared/account';
import { onSynced } from '../shared/synced';
import { bubblesSource } from '../bubbles/achievements';
import { escapeSource } from '../escape/achievements';
import { endless as escapeEndless } from '../escape/state/endless';
import { save as escapeSave } from '../escape/state/save';
import { marblesSource } from '../marbles/achievements';
import { endless as marblesEndless } from '../marbles/state/endless';
import { save as marblesSave } from '../marbles/state/save';
import { hiveSource } from '../hive/achievements';
import { jewelsSource } from '../jewels/achievements';
import { endless as hiveEndless } from '../hive/state/endless';
import { save as hiveSave } from '../hive/state/save';
import { arcade as jewelsArcade } from '../jewels/state/arcade';
import { endless as jewelsEndless } from '../jewels/state/endless';
import { save as jewelsSave } from '../jewels/state/save';
import { arcade } from '../bubbles/state/arcade';
import { endless as bubblesEndless } from '../bubbles/state/endless';
import { save as bubblesSave } from '../bubbles/state/save';
import { cratesSource } from '../crates/achievements';
import { catalogVersion } from '../crates/state/levels';
import { mine } from '../crates/state/mine';
import { save } from '../crates/state/save';
import { sharedLevels } from '../crates/state/shared';
import { testing } from '../crates/state/testing';
import { registerGlobal } from './global';
import { achievements } from './store';
import { watchAchievementSync } from './sync';

export function watchAchievements() {
  registerGlobal(achievements);
  achievements.register(cratesSource());
  achievements.register(bubblesSource());
  achievements.register(hiveSource());
  achievements.register(jewelsSource());
  achievements.register(escapeSource());
  achievements.register(marblesSource());
  const check = () => void achievements.check();
  onSynced(achievements.settle);
  save.onChange(check);
  escapeSave.onChange(check);
  marblesSave.onChange(check);
  mine.onChange(check);
  createRoot(() => {
    createEffect(on([catalogVersion, sharedLevels, testing], check, { defer: true }));
    // Bubbles: its progress, its Endless levels, Zen and Rush
    createEffect(on([bubblesSave.revision, bubblesEndless.count, arcade.zenTotal, arcade.rushBest], check, { defer: true }));
    // Hive: its progress and its Endless levels
    createEffect(on([hiveSave.revision, hiveEndless.count], check, { defer: true }));
    // Jewels: its progress, its Endless levels and its modes
    createEffect(on([jewelsSave.revision, jewelsEndless.count, () => jewelsArcade.total('zen'), ...(['classic', 'rush', 'whirl', 'lanterns', 'dig'] as const).map((m) => () => jewelsArcade.best(m))], check, { defer: true }));
    createEffect(on([escapeEndless.count, marblesEndless.count], check, { defer: true }));
    // progress from the account (other devices) came in
    createEffect(on(() => sync().status === 'ok' && sync().at, (ok) => { if (ok) check(); }, { defer: true }));
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  watchAchievementSync();
}

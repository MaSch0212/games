// Starts the achievements: registers every game's, checks them whenever the progress behind them changes, and syncs.
import { createEffect, createRoot, on } from 'solid-js';
import { sync } from '../shared/account';
import { bubblesSource } from '../bubbles/achievements';
import { hiveSource } from '../hive/achievements';
import { endless as hiveEndless } from '../hive/state/endless';
import { save as hiveSave } from '../hive/state/save';
import { arcade } from '../bubbles/state/arcade';
import { endless as bubblesEndless } from '../bubbles/state/endless';
import { save as bubblesSave } from '../bubbles/state/save';
import { sokobanSource } from '../sokoban/achievements';
import { catalogVersion } from '../sokoban/state/levels';
import { mine } from '../sokoban/state/mine';
import { save } from '../sokoban/state/save';
import { sharedLevels } from '../sokoban/state/shared';
import { testing } from '../sokoban/state/testing';
import { registerGlobal } from './global';
import { achievements } from './store';
import { watchAchievementSync } from './sync';

export function watchAchievements() {
  registerGlobal(achievements);
  achievements.register(sokobanSource());
  achievements.register(bubblesSource());
  achievements.register(hiveSource());
  const check = () => void achievements.check();
  save.onChange(check);
  mine.onChange(check);
  createRoot(() => {
    createEffect(on([catalogVersion, sharedLevels, testing], check, { defer: true }));
    // Bubbles: its progress, its Endless levels, Zen and Rush
    createEffect(on([bubblesSave.revision, bubblesEndless.count, arcade.zenTotal, arcade.rushBest], check, { defer: true }));
    // Hive: its progress and its Endless levels
    createEffect(on([hiveSave.revision, hiveEndless.count], check, { defer: true }));
    // progress from the account (other devices) came in
    createEffect(on(() => sync().status === 'ok' && sync().at, (ok) => { if (ok) check(); }, { defer: true }));
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  watchAchievementSync();
}

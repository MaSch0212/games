import { render } from 'solid-js/web';
import { App } from './App';
import { watchAccount } from './shared/account';
import { watchScores } from './shared/scores';
import { registerApp } from './shared/pwa';
import { watchHoliday } from './shared/holiday';
import { watchTheme } from './shared/theme';
import { watchForUpdates } from './sokoban/state/levels';
import { watchOutbox } from './sokoban/state/ratings';
import { watchSync } from './sokoban/state/sync';
import { watchMine } from './sokoban/state/mine';
import { fillOptimal } from './sokoban/state/fill-optimal';
import { watchAchievements } from './achievements/watch';

watchTheme();
watchHoliday();
render(() => <App />, document.getElementById('app')!);
watchForUpdates();
watchOutbox();
watchAccount();
watchSync();
watchScores();
watchMine();
void fillOptimal();
watchAchievements();
registerApp();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();

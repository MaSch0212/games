import './shared/renamed'; // first: moves the data saved under Crates' former name before anything reads it
import { render } from 'solid-js/web';
import { App } from './App';
import { watchAccount } from './shared/account';
import { watchScores } from './shared/scores';
import { registerApp } from './shared/pwa';
import { watchHoliday } from './shared/holiday';
import { watchTheme } from './shared/theme';
import { watchAudio } from './shared/audio';
import { watchForUpdates } from './crates/state/levels';
import { watchOutbox } from './crates/state/ratings';
import { watchSync as watchBubblesSync } from './bubbles/state/sync';
import { watchSync as watchHiveSync } from './hive/state/sync';
import { watchSync } from './crates/state/sync';
import { watchMine } from './crates/state/mine';
import { watchMine as watchBubblesMine } from './bubbles/state/mine';
import { watchMine as watchHiveMine } from './hive/state/mine';
import { fillOptimal } from './crates/state/fill-optimal';
import { watchAchievements } from './achievements/watch';

watchTheme();
watchAudio();
watchHoliday();
render(() => <App />, document.getElementById('app')!);
watchForUpdates();
watchOutbox();
watchAccount();
watchSync();
watchBubblesSync();
watchHiveSync();
watchScores();
watchMine();
watchBubblesMine();
watchHiveMine();
void fillOptimal();
watchAchievements();
registerApp();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();

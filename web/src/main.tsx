import { render } from 'solid-js/web';
import { App } from './App';
import { watchAccount } from './shared/account';
import { registerApp } from './shared/pwa';
import { watchForUpdates } from './sokoban/state/levels';
import { watchOutbox } from './sokoban/state/ratings';
import { watchSync } from './sokoban/state/sync';
import { watchMine } from './sokoban/state/mine';

render(() => <App />, document.getElementById('app')!);
watchForUpdates();
watchOutbox();
watchAccount();
watchSync();
watchMine();
registerApp();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();

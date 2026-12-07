import { render } from 'solid-js/web';
import { App } from './App';
import { registerApp } from './shared/pwa';
import { watchForUpdates } from './sokoban/state/levels';
import { watchOutbox } from './sokoban/state/ratings';

render(() => <App />, document.getElementById('app')!);
watchForUpdates();
watchOutbox();
registerApp();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();

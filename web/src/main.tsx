import { render } from 'solid-js/web';
import { App } from './App';
import { registerApp } from './shared/pwa';
import { watchForUpdates } from './sokoban/state/levels';

render(() => <App />, document.getElementById('app')!);
watchForUpdates();
registerApp();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();

// The service worker: it keeps the whole app on the device. A new version is downloaded in the background. One that is
// already there at start-up takes over right away; one arriving while the app is open is only offered to the player
// (a card on the home page, the games' overviews, UpdateMessage.tsx), so nothing reloads in mid-level.
import { createSignal } from 'solid-js';

const [waiting, setPendingUpdate] = createSignal<(() => void) | null>(null);
const [later, setLater] = createSignal(false);
/** What switches to the version that is ready, or null: there is none, or the player put it off. */
export const pendingUpdate = () => (later() ? null : waiting());
/** Not now: it is offered again the next time the app is opened. */
export const updateLater = () => setLater(true);

/** Announces a new version; apply switches to it. */
export const offerUpdate = (apply: () => void) => setPendingUpdate(() => apply);

export async function startWorker(container: ServiceWorkerContainer, reload: () => void, offer: (apply: () => void) => void): Promise<void> {
  try {
    const registration = await container.register('/sw.js');
    const takeOver = (worker: ServiceWorker) => {
      container.addEventListener('controllerchange', reload, { once: true });
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
    // without a controller this is the first download, not an update
    const watch = (worker: ServiceWorker | null) => worker?.addEventListener('statechange', () => {
      if (worker.state !== 'installed' || !container.controller) return;
      offer(() => (registration.waiting ? takeOver(registration.waiting) : reload()));
    });

    if (registration.waiting && container.controller) takeOver(registration.waiting);
    watch(registration.installing);
    registration.addEventListener('updatefound', () => watch(registration.installing));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  } catch { /* no HTTPS or blocked: the app works, just not offline */ }
}

export function registerApp() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void startWorker(navigator.serviceWorker, () => location.reload(), offerUpdate);
}

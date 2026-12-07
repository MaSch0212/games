// The service worker: it keeps the whole app on the device. A new version is downloaded in the background and takes
// over at the next start, never while the app is open.
export async function startWorker(container: ServiceWorkerContainer, reload: () => void): Promise<void> {
  try {
    const registration = await container.register('/sw.js');
    if (registration.waiting && container.controller) {
      container.addEventListener('controllerchange', reload, { once: true });
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  } catch { /* no HTTPS or blocked: the app works, just not offline */ }
}

export function registerApp() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void startWorker(navigator.serviceWorker, () => location.reload());
}

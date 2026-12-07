import { expect, test, vi } from 'vitest';
import { startWorker } from './pwa';

type State = 'installing' | 'waiting' | 'none';

function fake(state: State, controlled: boolean) {
  const worker = Object.assign(new EventTarget(), { postMessage: vi.fn(), state: state === 'waiting' ? 'installed' : 'installing' });
  const registration = Object.assign(new EventTarget(), {
    waiting: state === 'waiting' ? worker : null as typeof worker | null,
    installing: state === 'installing' ? worker : null as typeof worker | null,
    update: vi.fn(async () => {}),
  });
  const container = Object.assign(new EventTarget(), { controller: controlled ? {} : null, register: vi.fn(async () => registration) });
  /** The download finishes. */
  const installed = () => {
    Object.assign(registration, { installing: null, waiting: worker });
    worker.state = 'installed';
    worker.dispatchEvent(new Event('statechange'));
  };
  /** A new version appears while the app is open. */
  const found = () => {
    registration.installing = worker;
    registration.dispatchEvent(new Event('updatefound'));
  };
  const takeOver = () => container.dispatchEvent(new Event('controllerchange'));
  return { worker, registration, installed, found, takeOver, container: container as unknown as ServiceWorkerContainer };
}

const takeoverRequest = { type: 'SKIP_WAITING' };

test('a version downloaded earlier takes over at start-up and reloads once', async () => {
  const f = fake('waiting', true);
  const reload = vi.fn(), offer = vi.fn();
  await startWorker(f.container, reload, offer);
  expect(f.worker.postMessage).toHaveBeenCalledWith(takeoverRequest);
  f.takeOver();
  f.takeOver();
  expect([reload.mock.calls.length, offer.mock.calls.length]).toEqual([1, 0]);
});

test.each(['none', 'installing'] as State[])('a version arriving while the app is open (%s at start) is offered, not applied', async (state) => {
  const f = fake(state, true);
  const reload = vi.fn(), offer = vi.fn();
  await startWorker(f.container, reload, offer);
  if (state === 'none') f.found();
  f.installed();
  expect(offer).toHaveBeenCalledTimes(1);
  expect(f.worker.postMessage).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();

  offer.mock.calls[0][0](); // the player asks for it
  expect(f.worker.postMessage).toHaveBeenCalledWith(takeoverRequest);
  f.takeOver();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('asking for a version another tab already switched to just reloads', async () => {
  const f = fake('installing', true);
  const reload = vi.fn(), offer = vi.fn();
  await startWorker(f.container, reload, offer);
  f.installed();
  f.registration.waiting = null;
  offer.mock.calls[0][0]();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('the very first download offers nothing', async () => {
  const f = fake('installing', false);
  const offer = vi.fn();
  await startWorker(f.container, vi.fn(), offer);
  f.installed();
  expect(offer).not.toHaveBeenCalled();
});

test('a failing registration is ignored', async () => {
  const container = { register: () => Promise.reject(new Error('insecure')) } as unknown as ServiceWorkerContainer;
  await expect(startWorker(container, vi.fn(), vi.fn())).resolves.toBeUndefined();
});

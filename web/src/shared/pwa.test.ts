import { expect, test, vi } from 'vitest';
import { startWorker } from './pwa';

function fake(waiting: boolean, controlled: boolean) {
  const worker = { postMessage: vi.fn() };
  const container = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    register: vi.fn(async () => ({ waiting: waiting ? worker : null, update: vi.fn(async () => {}) })),
  });
  return { worker, container: container as unknown as ServiceWorkerContainer };
}

test('a version downloaded earlier takes over at start-up and reloads once', async () => {
  const { worker, container } = fake(true, true);
  const reload = vi.fn();
  await startWorker(container, reload);
  expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  container.dispatchEvent(new Event('controllerchange'));
  container.dispatchEvent(new Event('controllerchange'));
  expect(reload).toHaveBeenCalledTimes(1);
});

test('without a waiting version nothing reloads, also when one takes over later', async () => {
  const { container } = fake(false, true);
  const reload = vi.fn();
  await startWorker(container, reload);
  container.dispatchEvent(new Event('controllerchange'));
  expect(reload).not.toHaveBeenCalled();
});

test('a failing registration is ignored', async () => {
  const container = { register: () => Promise.reject(new Error('insecure')) } as unknown as ServiceWorkerContainer;
  await expect(startWorker(container, vi.fn())).resolves.toBeUndefined();
});

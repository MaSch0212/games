import { beforeEach, expect, test, vi } from 'vitest';
import { uuid } from '../../shared/uuid';

const doc = { version: 'v', campaign: [{ id: 'a' }], lab: { sets: [] } };
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test('uuid() makes v4 ids without randomUUID', () => {
  const ids = Array.from({ length: 50 }, uuid);
  for (const id of ids) expect(id).toMatch(V4);
  expect(new Set(ids).size).toBe(50);
});

test('campaign and lab share one request', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify(doc)));
  vi.stubGlobal('fetch', fetch);
  const { loadCampaign, loadLab } = await import('./levels');
  const [campaign, lab] = await Promise.all([loadCampaign(), loadLab()]);
  expect([campaign[0].id, lab.sets, fetch.mock.calls.length]).toEqual(['a', [], 1]);
});

test('a failed load is tried again', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Response(JSON.stringify(doc)));
  vi.stubGlobal('fetch', fetch);
  const { loadCampaign } = await import('./levels');
  await expect(loadCampaign()).rejects.toThrow('offline');
  expect((await loadCampaign())[0].id).toBe('a');
});

// ---- the copy kept on the device ----

const next = { version: 'w', campaign: [{ id: 'b' }], lab: { sets: [] } };
const offline = () => Promise.reject(new Error('offline'));

/** A server that has `current`; counts catalog downloads. */
function server(current: () => unknown) {
  const calls = { catalog: 0 };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/version')) return new Response(JSON.stringify({ version: (current() as typeof doc).version }));
    calls.catalog++;
    const body = current();
    return new Response(typeof body === 'string' ? body : JSON.stringify(body));
  }));
  return calls;
}

test('a downloaded catalog loads again without the server', async () => {
  server(() => doc);
  const levels = await import('./levels');
  await levels.loadCatalog();
  levels.forgetCatalog();
  vi.stubGlobal('fetch', offline);
  expect((await levels.loadCatalog()).version).toBe('v');
});

test('a changed catalog replaces the copy and is announced', async () => {
  let current = doc;
  server(() => current);
  const levels = await import('./levels');
  await levels.loadCatalog();
  expect(levels.catalogVersion()).toBe('');
  current = next;
  await levels.checkForUpdate();
  expect(levels.catalogVersion()).toBe('w');
  levels.forgetCatalog();
  vi.stubGlobal('fetch', offline);
  expect((await levels.loadCampaign())[0].id).toBe('b');
});

test('an unchanged catalog is not downloaded again', async () => {
  const calls = server(() => doc);
  const levels = await import('./levels');
  await levels.loadCatalog();
  await levels.checkForUpdate();
  expect([calls.catalog, levels.catalogVersion()]).toEqual([1, '']);
});

test.each([
  ['a login page', '<html>sign in</html>'],
  ['an empty catalog', { version: 'x', campaign: [], lab: { sets: [] } }],
  ['an error document', { error: 'nope' }],
])('%s does not replace the copy', async (_, answer) => {
  server(() => doc);
  const levels = await import('./levels');
  await levels.loadCatalog();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url.endsWith('/version') ? '{"version":"x"}'
    : typeof answer === 'string' ? answer : JSON.stringify(answer))));
  await levels.checkForUpdate();
  levels.forgetCatalog();
  vi.stubGlobal('fetch', offline);
  expect((await levels.loadCatalog()).version).toBe('v');
});

test('checking offline does nothing', async () => {
  server(() => doc);
  const levels = await import('./levels');
  await levels.loadCatalog();
  vi.stubGlobal('fetch', offline);
  await expect(levels.checkForUpdate()).resolves.toBeUndefined();
});

test('levels that failed to load are announced once the server is back', async () => {
  vi.stubGlobal('fetch', offline);
  const levels = await import('./levels');
  await expect(levels.loadCatalog()).rejects.toThrow();
  server(() => doc);
  await levels.checkForUpdate();
  expect(levels.catalogVersion()).toBe('v');
});

test('without usable storage the levels still load from the server', async () => {
  vi.stubGlobal('indexedDB', { open: () => { throw new Error('blocked'); } });
  server(() => doc);
  const { loadCatalog } = await import('./levels');
  expect((await loadCatalog()).version).toBe('v');
});

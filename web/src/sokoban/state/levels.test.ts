import { beforeEach, expect, test, vi } from 'vitest';
import { uuid } from '../../shared/uuid';

const doc = { version: 'v', campaign: [{ id: 'a' }], lab: { sets: [] } };
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

beforeEach(() => vi.resetModules());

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

import { describe, expect, it, vi } from 'vitest';
import { winRate } from './generator.js';
import { firstLevel as first } from './generator-first';

vi.setConfig({ testTimeout: 30_000 }); // sixty games are played for each level

describe('generated levels', () => {
  it.each(['collect', 'frost', 'keys', 'lantern', 'fuse'])('are won by nearly every casual player, also the hardest: %s', (feature) => {
    const rate = (tier: number) => [1, 200, 400].reduce((n, s) => n + winRate(first(tier, [feature], s), 40), 0) / 3;
    for (const tier of [1, 5]) expect(rate(tier), `${feature}, tier ${tier}`).toBeGreaterThan(0.75);
  });
});

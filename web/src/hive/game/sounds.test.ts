import game from './Game.tsx?raw'; // the source, to see what it plays
import { describe, expect, it } from 'vitest';
import { PLAY_SOUNDS } from './sounds';

describe('hive sounds', () => {
  it('names a sound, or why none, for every play event Game.tsx reports', () => {
    const events = [...game.matchAll(/heard\('(\w+)'\)/g)].map((m) => m[1]);
    expect(events.length).toBeGreaterThan(0);
    const missing = [...new Set(events)].filter((e) => !(e in PLAY_SOUNDS));
    expect(missing, 'add these to PLAY_SOUNDS in sounds.ts (see docs/audio.md)').toEqual([]);
  });

  it('every listed event is reported by Game.tsx', () => {
    for (const k of Object.keys(PLAY_SOUNDS)) {
      if ('silent' in PLAY_SOUNDS[k]) continue;
      expect(game, `Game.tsx never calls heard('${k}')`).toContain(`heard('${k}')`);
    }
  });
});

import renderer from './renderer.js?raw'; // the source, to see what it can do
import { describe, expect, it } from 'vitest';
import { initialState, loadLevel, shoot } from '../core/engine.js';
import { CHAPTERS } from '../core/features.js';
import { SHOT_SOUNDS, SPECIAL_SOUNDS } from './sounds';


describe('bubbles sounds', () => {
  it('has a sound, or a reason for none, for everything a shot can do', () => {
    const L = loadLevel({ cols: 9, rows: ['112233'], seed: 1, shots: 30 });
    const r = shoot(L, initialState(L), 90)!;
    const missing = Object.keys(r).filter((k) => !(k in SHOT_SOUNDS));
    expect(missing, 'add these to SHOT_SOUNDS in sounds.ts (see docs/audio.md)').toEqual([]);
  });

  it('plays what SHOT_SOUNDS says', () => {
    for (const [k, rule] of Object.entries(SHOT_SOUNDS)) {
      if ('silent' in rule) continue;
      expect(renderer, `renderer.js never plays ${rule.sfx} (for ${k})`).toContain(`sound('${rule.sfx}'`);
      if (k !== 'path') expect(renderer, `landSound never reads shot.${k}`).toMatch(new RegExp(`shot\\.${k}\\b`));
    }
  });

  it('says how every special bubble is heard', () => {
    const missing = CHAPTERS.filter((f) => f !== 'basics').filter((f) => !(f in SPECIAL_SOUNDS));
    expect(missing, 'add the new special to SPECIAL_SOUNDS in sounds.ts').toEqual([]);
  });
});

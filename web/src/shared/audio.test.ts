import { describe, expect, it, vi } from 'vitest';

/** The module fresh, as at a page load with what localStorage holds now. */
async function fresh() {
  vi.resetModules();
  return import('./audio');
}

describe('audio settings', () => {
  it('start with effects at 50 % and music at 25 %, both on', async () => {
    const a = await fresh();
    expect(a.audioPrefs()).toEqual({ sfx: { on: true, volume: 0.5 }, music: { on: true, volume: 0.25 } });
  });

  it('are kept on the device', async () => {
    let a = await fresh();
    a.setVolume('music', 0.6);
    a.setOn('sfx', false);
    a = await fresh();
    expect(a.audioPrefs()).toEqual({ sfx: { on: false, volume: 0.5 }, music: { on: true, volume: 0.6 } });
  });

  it('turn a channel on when its volume is raised, and keep volumes between 0 and 1', async () => {
    const a = await fresh();
    a.setOn('music', false);
    a.setVolume('music', 2);
    expect(a.audioPrefs().music).toEqual({ on: true, volume: 1 });
    a.setVolume('music', -1);
    expect(a.audioPrefs().music.volume).toBe(0);
  });

  it('fall back to the defaults for what is broken in storage', async () => {
    localStorage.setItem('games.audio', JSON.stringify({ sfx: { on: 'yes', volume: 7 }, music: null }));
    const a = await fresh();
    expect(a.audioPrefs()).toEqual({ sfx: { on: true, volume: 1 }, music: { on: true, volume: 0.25 } });
    localStorage.setItem('games.audio', '{');
    expect((await fresh()).audioPrefs()).toEqual({ sfx: { on: true, volume: 0.5 }, music: { on: true, volume: 0.25 } });
  });

  it('play nothing and throw nothing without Web Audio (before the first touch or in old browsers)', async () => {
    const a = await fresh();
    expect(() => { a.sfx('pop'); a.jingle('win'); a.setMusic('menu'); }).not.toThrow();
    expect(a.audioState()).toMatchObject({ context: 'none', music: null, loaded: 0 });
  });
});

describe('interface sounds', () => {
  const html = (s: string) => { document.body.innerHTML = s; return document.body.firstElementChild!; };

  it('tap for buttons, open for links forward, close for the way back, choose for choices, on and off for switches', async () => {
    const { uiSoundFor } = await fresh();
    expect(uiSoundFor(html('<button>Ok</button>'))).toBe('tap');
    expect(uiSoundFor(html('<a href="/crates"><b>Crates</b></a>').querySelector('b'))).toBe('open');
    expect(uiSoundFor(html('<a data-sfx="close" href="/">Games</a>'))).toBe('close');
    expect(uiSoundFor(html('<button role="radio">Dark</button>'))).toBe('choose');
    expect(uiSoundFor(html('<button role="menuitemradio" aria-checked="false">Not 3 stars</button>'))).toBe('choose');
    // a button is asked before its click has done anything, a checkbox has changed already
    expect(uiSoundFor(html('<button aria-pressed="false">Pull</button>'))).toBe('on');
    expect(uiSoundFor(html('<button aria-pressed="true">Pull</button>'))).toBe('off');
    expect(uiSoundFor(html('<button role="switch" aria-checked="true">Left-handed</button>'))).toBe('off');
    expect(uiSoundFor(html('<button role="checkbox" aria-checked="false">Ice</button>'))).toBe('on');
    expect(uiSoundFor(html('<input type="checkbox" checked>'))).toBe('on');
    expect(uiSoundFor(html('<input type="checkbox">'))).toBe('off');
    expect(uiSoundFor(html('<details><summary>Table</summary></details>').querySelector('summary'))).toBe('open');
    expect(uiSoundFor(html('<details open><summary>Table</summary></details>').querySelector('summary'))).toBe('close');
  });

  it('follow data-sfx, stay quiet for disabled buttons and for what is not a control', async () => {
    const { uiSoundFor } = await fresh();
    expect(uiSoundFor(html('<div data-sfx="none"><button>Undo</button></div>').querySelector('button'))).toBeNull();
    expect(uiSoundFor(html('<button data-sfx="open">Help</button>'))).toBe('open');
    expect(uiSoundFor(html('<button disabled>Tip</button>'))).toBeNull();
    expect(uiSoundFor(html('<canvas></canvas>'))).toBeNull();
    expect(uiSoundFor(null)).toBeNull();
  });
});

describe('notes that climb', () => {
  it('stay in the key, never fall, and do not get shrill, however many there are', async () => {
    const { climb } = await fresh();
    for (const n of [1, 2, 7, 11, 40]) {
      const semis = Array.from({ length: n }, (_, k) => 12 * Math.log2(climb(k, n)));
      expect(semis[0]).toBe(0);
      for (const [k, s] of semis.entries()) {
        expect([0, 2, 4, 7, 9]).toContain(Math.round(s) % 12);
        expect(s).toBeGreaterThanOrEqual(semis[Math.max(0, k - 1)]);
        expect(s).toBeLessThanOrEqual(16.001);
      }
    }
  });
});

describe('the silent switch', () => {
  it('asks for an ambient audio session (silenced by a muted iPhone) where the browser has one', async () => {
    const { ambientSession } = await import('./audio');
    const nav = { audioSession: { type: 'auto' } } as unknown as Navigator;
    expect(ambientSession(nav)).toBe(true);
    expect((nav as unknown as { audioSession: { type: string } }).audioSession.type).toBe('ambient');
    expect(ambientSession({} as Navigator)).toBe(false); // no such session: nothing to set
  });
});

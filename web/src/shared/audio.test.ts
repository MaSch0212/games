// @ts-expect-error the app's types are the browser's, without Node's
import { readFileSync } from 'node:fs';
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

describe('music', () => {
  it('has a file for every track, and no file without one', async () => {
    const { MUSIC } = await fresh();
    const files = Object.keys(import.meta.glob('../../public/audio/music/*.mp3')).map((f) => f.split('/').pop()!.replace('.mp3', ''));
    expect(files.sort()).toEqual(Object.values(MUSIC).sort());
  });

  /** jsdom has neither Web Audio nor a playing <audio>: stand-ins that note what they are told. `clock` is the context's time. */
  function browser(may: { state?: string; play?: boolean; decode?: boolean } = {}) {
    const seen = { fetched: [] as string[], decoded: 0, clock: 0, elements: [] as FakeAudio[], sources: [] as FakeSource[] };
    class FakeAudio extends EventTarget {
      currentTime = 0; duration = 200; paused = true; loop = false;
      constructor() { super(); seen.elements.push(this); }
      set src(_: string) { this.dispatchEvent(new Event('loadedmetadata')); }
      play() { if (may.play === false) return Promise.reject(new Error('NotAllowedError')); this.paused = false; return Promise.resolve(); }
      pause() { this.paused = true; }
    }
    class FakeSource {
      buffer: unknown = null; loop = false; loopStart = 0; loopEnd = 0; from = -1; stopped = false;
      constructor() { seen.sources.push(this); }
      connect(n: unknown) { return n; }
      disconnect() {}
      start(_: number, from: number) { this.from = from; }
      stop() { this.stopped = true; }
    }
    const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = () => ({ gain: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: (n: unknown) => n, disconnect() {} });
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('AudioContext', class extends EventTarget {
      state = may.state ?? 'running'; destination = {}; createGain = node; createDynamicsCompressor = node; createMediaElementSource = node;
      get currentTime() { return seen.clock; }
      createBufferSource = () => new FakeSource();
      decodeAudioData = (b: ArrayBuffer) => {
        if (b.byteLength !== 8) return Promise.resolve({}); // an effect
        seen.decoded++;
        return may.decode === false ? Promise.reject(new Error('EncodingError')) : Promise.resolve({ duration: 200 });
      };
      resume = () => Promise.resolve(); suspend = () => Promise.resolve(); close = () => { this.state = 'closed'; return Promise.resolve(); };
    });
    vi.stubGlobal('fetch', (url: string) => {
      if (url.includes('/music/')) seen.fetched.push(url);
      return Promise.resolve({ ok: true, blob: () => Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }), arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) });
    });
    const listening = vi.spyOn(document, 'addEventListener'); // taken off again: a later test's touch is not for this one's module
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    return { seen, restore: () => {
      for (const [type, f, o] of listening.mock.calls) document.removeEventListener(type, f, o);
      listening.mockRestore();
      Object.assign(URL, { createObjectURL, revokeObjectURL });
      vi.unstubAllGlobals();
    } };
  }
  const settled = () => new Promise((r) => setTimeout(r, 30));
  const touch = () => document.dispatchEvent(new Event('pointerdown'));

  it('loops from memory and goes on where each track left off, also after a reload', async () => {
    const { seen, restore } = browser();
    try {
      let a = await fresh();
      a.watchAudio();
      a.setMusic('crates');
      touch();
      await vi.waitFor(() => expect(seen.sources).toHaveLength(1));
      expect(seen.fetched).toEqual(['/audio/music/night-shift.mp3']);
      expect(seen.sources[0]).toMatchObject({ loop: true, loopStart: 0, loopEnd: 200, from: 0 }); // the first time from its beginning
      seen.clock = 242.3; // once round and on
      a.setMusic('menu'); // out of the level
      await vi.waitFor(() => expect(seen.sources).toHaveLength(2));
      expect(seen.sources[1]!.from).toBe(0);
      await vi.waitFor(() => expect(seen.sources[0]!.stopped).toBe(true), 2000); // faded out: its memory is let go
      expect(a.audioState().tracks).toEqual(['menu']);
      a.setMusic('crates'); // and into the next one
      await vi.waitFor(() => expect(seen.sources).toHaveLength(3));
      expect(seen.sources[2]!.from).toBeCloseTo(42.3);
      expect(seen.fetched).toHaveLength(2); // not fetched again

      seen.clock += 10;
      window.dispatchEvent(new Event('pagehide')); // a reload
      a = await fresh();
      a.watchAudio();
      a.setMusic('crates');
      touch();
      await vi.waitFor(() => expect(seen.sources.at(-1)!.from).toBeCloseTo(52.3));
    } finally { restore(); }
  });

  it('is neither fetched nor decoded while music is off, and let go when it is switched off', async () => {
    const { seen, restore } = browser();
    try {
      const a = await fresh();
      a.setOn('music', false);
      a.watchAudio();
      a.setMusic('crates');
      touch();
      a.setMusic('menu');
      touch();
      await settled();
      expect(seen).toMatchObject({ fetched: [], decoded: 0 });
      a.setOn('music', true);
      a.setOn('music', false); // off again before the file has come
      await settled();
      expect(seen.decoded).toBe(0);
      expect(a.audioState().tracks).toEqual([]);
      a.setOn('music', true);
      await vi.waitFor(() => expect(a.audioState().musicPlaying).toBe(true));
      a.setOn('music', false);
      await vi.waitFor(() => expect(a.audioState().tracks).toEqual([]), 2000);
      expect(seen.sources[0]!.stopped).toBe(true);
    } finally { restore(); }
  });

  it('decodes only the track wanted in the end when the page changes quickly', async () => {
    const { seen, restore } = browser();
    try {
      const a = await fresh();
      a.watchAudio();
      touch();
      for (const t of ['menu', 'crates', 'hive', 'crates'] as const) a.setMusic(t);
      await vi.waitFor(() => expect(a.audioState()).toMatchObject({ music: 'crates', musicPlaying: true }));
      expect(seen.decoded).toBe(1);
    } finally { restore(); }
  });

  it('starts with the page where the browser allows it, without a touch', async () => {
    const { seen, restore } = browser();
    try {
      const a = await fresh();
      a.setMusic('menu');
      a.watchAudio();
      await vi.waitFor(() => expect(seen.sources).toHaveLength(1));
    } finally { restore(); }
  });

  it('waits for a touch where the browser does not allow it, and makes no context before', async () => {
    const { seen, restore } = browser({ state: 'suspended' });
    try {
      const a = await fresh();
      a.watchAudio();
      a.setMusic('menu');
      await settled();
      expect(seen.decoded).toBe(0);
      expect(a.audioState().context).toBe('none');
    } finally { restore(); }
  });

  it('plays as an <audio> where it cannot be decoded, tried again with the next touch when refused', async () => {
    const may = { play: false, decode: false };
    const { seen, restore } = browser(may);
    try {
      const a = await fresh();
      a.watchAudio();
      a.setMusic('menu');
      touch(); // the start of a swipe, say: no permission yet
      await vi.waitFor(() => expect(seen.elements).toHaveLength(1));
      await settled();
      expect(seen.elements[0]).toMatchObject({ loop: true, paused: true });
      may.play = true;
      document.dispatchEvent(new Event('touchend'));
      expect(seen.elements[0]!.paused).toBe(false);
    } finally { restore(); }
  });

  it('leaves the silence the MP3 encoder adds out of the loop, in every file', async () => {
    const { loopOf, MUSIC } = await fresh();
    for (const name of Object.values(MUSIC)) {
      const f = readFileSync(`web/public/audio/music/${name}.mp3`), loop = loopOf(new Uint8Array(f).buffer);
      const { end } = loop(1000), { start } = loop(1000), length = end - start; // far too long: the silence is still in it
      expect(start, name).toBeCloseTo(1105 / 44100, 5);
      const cut = loop(length); // cut off by the browser already
      expect(cut.start, name).toBe(0);
      expect(cut.end, name).toBeCloseTo(length, 5);
      if (name === 'way-out') expect(length).toBeCloseTo(222.857, 3); // 104 bars at 112
    }
    expect(loopOf(new ArrayBuffer(500))(3)).toEqual({ start: 0, end: 3 }); // not known: the whole of it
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

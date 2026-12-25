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

  it('goes on where each track left off, also after a reload', async () => {
    // jsdom has neither Web Audio nor a playing <audio>: stand-ins that note what they are told
    const made: FakeAudio[] = [];
    class FakeAudio extends EventTarget {
      currentTime = 0; duration = 200; readyState = 0; paused = true; loop = false; preload = ''; file = '';
      constructor() { super(); made.push(this); }
      set src(v: string) { this.file = v; this.readyState = 4; this.dispatchEvent(new Event('loadedmetadata')); }
      play() { this.paused = false; return Promise.resolve(); }
      pause() { this.paused = true; }
    }
    const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = () => ({ gain: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: (n: unknown) => n });
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('AudioContext', class extends EventTarget { state = 'running'; close = () => Promise.resolve(); currentTime = 0; destination = {}; createGain = node; createDynamicsCompressor = node; createMediaElementSource = node; decodeAudioData = () => Promise.resolve({}); });
    vi.stubGlobal('fetch', (url: string) => Promise.resolve({ ok: true, blob: () => Promise.resolve(url), arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }));
    const real = URL.createObjectURL;
    URL.createObjectURL = (b) => String(b);
    try {
      let a = await fresh();
      a.watchAudio();
      a.setMusic('crates');
      document.dispatchEvent(new Event('pointerdown'));
      await vi.waitFor(() => expect(made[0]?.paused).toBe(false));
      expect(made[0]!.file).toBe('/audio/music/night-shift.mp3');
      expect(made[0]!.currentTime).toBe(0); // the first time from its beginning
      made[0]!.currentTime = 42.3;
      a.setMusic('menu'); // out of the level
      await vi.waitFor(() => expect(made[1]?.paused).toBe(false));
      expect(made[1]!.currentTime).toBe(0);
      a.setMusic('crates'); // and into the next one
      expect(made).toHaveLength(2);
      expect(made[0]!.currentTime).toBe(42.3);

      made[0]!.currentTime = 77.8;
      window.dispatchEvent(new Event('pagehide')); // a reload
      made.length = 0;
      a = await fresh();
      a.watchAudio();
      a.setMusic('crates');
      document.dispatchEvent(new Event('pointerdown'));
      await vi.waitFor(() => expect(made.some((e) => e.file.includes('night-shift') && !e.paused && e.currentTime === 78)).toBe(true));
    } finally { URL.createObjectURL = real; vi.unstubAllGlobals(); }
  });

  /** Stand-ins for a browser: `state` of a new AudioContext, and whether an <audio> may play. */
  function browser(may: { state: string; play: boolean }) {
    const made: FakeAudio[] = [];
    class FakeAudio extends EventTarget {
      currentTime = 0; duration = 200; readyState = 0; paused = true;
      constructor() { super(); made.push(this); }
      set src(_: string) { this.readyState = 4; this.dispatchEvent(new Event('loadedmetadata')); }
      play() { if (!may.play) return Promise.reject(new Error('NotAllowedError')); this.paused = false; return Promise.resolve(); }
      pause() { this.paused = true; }
    }
    const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = () => ({ gain: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: (n: unknown) => n });
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('AudioContext', class extends EventTarget {
      state = may.state; currentTime = 0; destination = {}; createGain = node; createDynamicsCompressor = node; createMediaElementSource = node;
      decodeAudioData = () => Promise.resolve({}); resume = () => Promise.resolve(); close = () => { this.state = 'closed'; return Promise.resolve(); };
    });
    vi.stubGlobal('fetch', (url: string) => Promise.resolve({ ok: true, blob: () => Promise.resolve(url), arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }));
    const real = URL.createObjectURL;
    URL.createObjectURL = (b) => String(b);
    return { made, restore: () => { URL.createObjectURL = real; vi.unstubAllGlobals(); } };
  }
  const settled = () => new Promise((r) => setTimeout(r, 30));

  it('starts with the page where the browser allows it, without a touch', async () => {
    const { made, restore } = browser({ state: 'running', play: true });
    try {
      const a = await fresh();
      a.setMusic('menu');
      a.watchAudio();
      await vi.waitFor(() => expect(made[0]?.paused).toBe(false));
    } finally { restore(); }
  });

  it('waits for a touch where the browser does not allow it, and makes no context before', async () => {
    const { made, restore } = browser({ state: 'suspended', play: true });
    try {
      const a = await fresh();
      a.watchAudio();
      a.setMusic('menu');
      await settled();
      expect(made).toHaveLength(0);
      expect(a.audioState().context).toBe('none');
    } finally { restore(); }
  });

  it('is tried again with the next touch when the browser refused to play it', async () => {
    const may = { state: 'running', play: false };
    const { made, restore } = browser(may);
    try {
      const a = await fresh();
      a.watchAudio();
      a.setMusic('menu');
      document.dispatchEvent(new Event('pointerdown')); // the start of a swipe, say: no permission yet
      await settled();
      expect(made[0]!.paused).toBe(true);
      may.play = true;
      document.dispatchEvent(new Event('touchend'));
      expect(made[0]!.paused).toBe(false);
    } finally { restore(); }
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

// Sound effects and music for the whole app (docs/audio.md: what each sound is, where it comes from and why).
//
// Two channels, each with its own switch and volume in the settings (kept in localStorage under "games.audio"):
// effects (game sounds, jingles and the interface) start at 50 %, music at 25 %. The volume is the amplitude, as in a
// browser's media player.
//
// Most browsers only allow sound after the player touched the page: the AudioContext is made on the first tap, click or
// key, and nothing plays before (no error, no queue). Where sound is allowed at once (an installed app, a site often
// played with sound, the player's own setting) the music starts with the page: `startAtOnce` asks. Effects are small MP3 files, all loaded at that moment and played from
// memory with Web Audio, so they come at once and may overlap. Music is played from
// memory too, as only that loops without a gap (a looping <audio> falls silent for a moment at the loop, on iOS twice). A
// decoded track takes about 90 MB, so it is decoded only while music is on, one at a time, and let go once it has faded
// out. It is crossfaded when the page changes to another track. Each track goes on where it left off, also
// after a reload, so nobody hears the same beginning with every level. While the page is hidden nothing plays.
//
// A muted phone stays silent: a page cannot read the ringer switch, but it can ask for an "ambient" audio session
// (navigator.audioSession, Safari 16.4 and later), which iOS silences with the switch, as it does a game app's sounds,
// and which lets the player's own music play on. Where the browser has no such session, the app's own switches apply.
import { createSignal } from 'solid-js';

export type Channel = 'sfx' | 'music';
export type Prefs = Record<Channel, { on: boolean; volume: number }>;
/**
 * The music: a tune for every place, and its file in audio/music/. A changed file needs a new name: the service worker
 * keeps what it has played and never asks for it again (vite.config.ts).
 */
export const MUSIC = {
  menu: 'front-door', crates: 'night-shift', hive: 'six-sides', escape: 'way-out', marbles: 'round-and-round',
  bubbles: 'up-they-go', 'bubbles-zen': 'up-they-go-zen', 'bubbles-rush': 'up-they-go-rush',
  jewels: 'facets', 'jewels-zen': 'facets-zen', 'jewels-rush': 'facets-rush',
} as const;
export type Track = keyof typeof MUSIC;
export type Jingle = 'win' | 'lose';
/** Every effect there is. What each is for: shared/dev/sounds-used.ts, shown on /dev/sounds. */
export const SFX = [
  'tap', 'choose', 'on', 'off', 'open', 'close', 'slide', 'found',
  'undo', 'restart', 'fall',
  'step', 'push', 'bump', 'target', 'pickup', 'click', 'teleport', 'zap', 'glide', 'crumble', 'paint', 'stuck', 'tip',
  'shoot', 'bounce', 'land', 'pop', 'blast', 'swap', 'drop', 'melt', 'stone', 'bonus', 'honey',
  'gem', 'trade', 'match', 'settle', 'thunder', 'prism', 'away', 'shuffle',
  'block', 'rub', 'leave', 'peel', 'smash', 'gate',
  'marble-pour', 'marble-tick', 'tray-full', 'box-open', 'belt-warn', 'belt-over', 'hiss', 'purr',
  'star', 'stamp',
] as const;
export type Sfx = (typeof SFX)[number];

const KEY = 'games.audio';
export const DEFAULT_PREFS: Prefs = { sfx: { on: true, volume: 0.5 }, music: { on: true, volume: 0.25 } };
/** The volume a channel has until the player sets another. */
export const usualVolume = (c: Channel) => DEFAULT_PREFS[c].volume;

/** How many files a sound has (picked at random, never the same twice in a row); the rest have one. */
const VARIANTS: Partial<Record<Sfx, number>> = { tap: 3, choose: 3, slide: 3, step: 5, push: 5, bump: 3, fall: 2, teleport: 2, zap: 2, bounce: 3, land: 3, pop: 4, blast: 3, swap: 2, stamp: 3, glide: 3, crumble: 3, paint: 3, drop: 3, melt: 2, stone: 2, honey: 3, gem: 3, trade: 3, match: 3, settle: 3, thunder: 2, shuffle: 2, block: 3, rub: 5, leave: 3, peel: 2, smash: 2, gate: 2, 'marble-pour': 3, 'marble-tick': 4, 'tray-full': 2, 'box-open': 3, hiss: 2, purr: 2 };
/**
 * Every file is levelled alike (docs/audio.md); what happens all the time is set lower here, so it stays in the
 * background: steps with every move, bounces and pops many at a time, the tap of every button. The stamp of a badge is louder: it has to land.
 */
const LEVEL: Partial<Record<Sfx, number>> = { step: 0.3, bounce: 0.35, tap: 0.6, choose: 0.8, on: 0.8, off: 0.8, slide: 0.8, push: 0.8, pop: 0.7, land: 0.7, shoot: 0.8, stamp: 1.35, glide: 0.3, crumble: 0.5, paint: 0.6, drop: 0.8, melt: 0.6, stone: 0.9, honey: 0.8, gem: 0.4, trade: 0.55, match: 0.8, settle: 0.4, shuffle: 0.7, block: 0.8, rub: 0.3, leave: 0.8, gate: 0.8, 'marble-pour': 0.7, 'marble-tick': 0.35, 'tray-full': 0.75, 'box-open': 0.7, 'belt-warn': 0.7, 'belt-over': 0.9, hiss: 0.5, purr: 0.8 };
/**
 * These are notes in F major, the key of the menus' music (docs/audio.md). Over another track they move to its key, so
 * many semitones up, and their pitch does not vary: they would be out of tune. The others are knocks, drops and pops.
 */
const TUNED: ReadonlySet<Sfx> = new Set<Sfx>(['tap', 'choose', 'on', 'off', 'open', 'close', 'slide', 'found', 'undo', 'restart', 'tip', 'stuck', 'target', 'pickup', 'honey', 'match', 'prism', 'bonus', 'star', 'tray-full']);
const KEY_OF: Record<Track, number> = { menu: 0, crates: 1, hive: -2, escape: 0, marbles: -3, bubbles: 2, 'bubbles-zen': 2, 'bubbles-rush': 2, jewels: -1, 'jewels-zen': -1, 'jewels-rush': -1 };
/** The rate that brings a note into the key of the music playing. */
const inKey = () => 2 ** ((current ? KEY_OF[current] : 0) / 12);
/** The rate of the k-th of n notes that climb the five notes of the key, at most an octave and a third: a row of any length stays in tune. */
export function climb(k: number, n: number) {
  const top = Math.min(n - 1, 7), step = n > 1 ? Math.round((k * top) / (n - 1)) : 0;
  return 2 ** ((12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5]) / 12);
}
/** At most this many effects at once: a big chain of pops must not pile up into noise (or a crackle). */
const MAX_VOICES = 16;

const clamp01 = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

function loadPrefs(): Prefs {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const ch = (c: Channel) => ({ on: typeof s?.[c]?.on === 'boolean' ? s[c].on : DEFAULT_PREFS[c].on, volume: clamp01(s?.[c]?.volume, DEFAULT_PREFS[c].volume) });
    return { sfx: ch('sfx'), music: ch('music') };
  } catch { return structuredClone(DEFAULT_PREFS); }
}

const [prefs, setPrefs] = createSignal<Prefs>(loadPrefs());
/** The settings: per channel whether it is on and its volume (0 to 1). */
export const audioPrefs = prefs;

function update(c: Channel, change: Partial<Prefs[Channel]>) {
  const next = { ...prefs(), [c]: { ...prefs()[c], ...change } };
  setPrefs(next);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  applyVolumes();
  if (c === 'music') syncMusic();
}
export const setVolume = (c: Channel, volume: number) => update(c, { volume: clamp01(volume, prefs()[c].volume), ...(volume > 0 ? { on: true } : {}) });
export const setOn = (c: Channel, on: boolean) => update(c, { on });

// The first start: both channels are muted, at their usual volumes, until the player turns them on in the sound setup
// (SoundSetup.tsx).
// "pending" while it is open, "done" after.
const SETUP_KEY = 'games.soundSetup';
const setupState = () => { try { return localStorage.getItem(SETUP_KEY); } catch { return 'done'; } };
export const soundSetupDone = () => setupState() === 'done';
/** Mutes both channels once, at the very first start (a reload before the setup is done keeps what was set in it). */
export function beginSoundSetup() {
  if (setupState() != null) return;
  for (const c of ['sfx', 'music'] as const) update(c, { on: false, volume: usualVolume(c) });
  try { localStorage.setItem(SETUP_KEY, 'pending'); } catch { /* storage unavailable */ }
}
export function finishSoundSetup() {
  try { localStorage.setItem(SETUP_KEY, 'done'); } catch { /* storage unavailable */ }
}

/** The gain a channel plays at now: 0 when switched off. */
const level = (c: Channel) => (prefs()[c].on ? prefs()[c].volume : 0);

// ---- the engine ----
let ctx: AudioContext | null = null;
let sfxBus: GainNode, musicBus: GainNode, duck: GainNode;
const buffers = new Map<string, AudioBuffer | null>(); // null: loading (or failed)
let voices = 0;
const recent: string[] = []; // the last effects played (audioState)

const AC = () => (typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as any).webkitAudioContext as typeof AudioContext | undefined);

/** Asks for the ambient audio session (see the head of this file), before anything plays. */
export function ambientSession(nav: Navigator | undefined = typeof navigator === 'undefined' ? undefined : navigator) {
  const session = (nav as (Navigator & { audioSession?: { type: string } }) | undefined)?.audioSession;
  if (!session) return false;
  try { session.type = 'ambient'; return true; } catch { return false; }
}
ambientSession(); // at once: before the first sound or track

function setup(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = AC();
  if (!Ctor) return null;
  ambientSession();
  try { ctx = new Ctor({ latencyHint: 'interactive' }); } catch { return null; }
  // effects -> a limiter (many pops at once never clip) -> out; music -> its ducking for jingles -> out
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.002; limiter.release.value = 0.15;
  sfxBus = ctx.createGain();
  sfxBus.connect(limiter).connect(ctx.destination);
  duck = ctx.createGain();
  duck.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.connect(duck);
  applyVolumes(true);
  return ctx;
}

function applyVolumes(now = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [bus, c] of [[sfxBus, 'sfx'], [musicBus, 'music']] as const) {
    if (now) bus.gain.value = level(c);
    else bus.gain.setTargetAtTime(level(c), t, 0.03);
  }
}

const sfxUrl = (name: string) => `/audio/sfx/${name}.mp3`;

async function loadBuffer(name: string, url: string): Promise<AudioBuffer | null> {
  if (buffers.has(name)) return buffers.get(name) ?? null;
  buffers.set(name, null);
  try {
    const data = await (await fetch(url)).arrayBuffer();
    const buf = await ctx!.decodeAudioData(data);
    buffers.set(name, buf);
    return buf;
  } catch {
    buffers.delete(name); // tried again next time
    return null;
  }
}

/** Every effect's files, loaded once sound is allowed. */
function preload() {
  for (const id of SFX) {
    const n = VARIANTS[id] ?? 1;
    for (let k = 1; k <= n; k++) { const name = n > 1 ? `${id}-${k}` : id; void loadBuffer(name, sfxUrl(name)); }
  }
  for (const j of ['win', 'lose'] as Jingle[]) void loadBuffer(`jingle-${j}`, sfxUrl(j));
}

function playBuffer(name: string, buf: AudioBuffer, gain: number, rate: number, delay: number): { src: AudioBufferSourceNode; gain: GainNode } | null {
  if (!ctx || voices >= MAX_VOICES) return null;
  recent.push(name);
  if (recent.length > 30) recent.shift();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(sfxBus);
  voices++;
  src.onended = () => { voices--; g.disconnect(); };
  src.start(ctx.currentTime + Math.max(0, delay));
  return { src, gain: g };
}

/** How many takes a sound has (for /dev/sounds). */
export const takesOf = (id: Sfx) => VARIANTS[id] ?? 1;

const lastTake = new Map<Sfx, number>();
/**
 * Plays an effect. rate: its pitch (and speed), 1 as recorded; gain: louder or softer than usual; delay: seconds from
 * now. Each play varies the pitch by up to ±3 % on top, so even one file never sounds the same twice in a row; the
 * notes (TUNED) stay in tune with the music and vary a little in loudness instead.
 */
export function sfx(id: Sfx, o: { rate?: number; gain?: number; delay?: number } = {}) {
  if (!ctx || level('sfx') <= 0 || ctx.state === 'closed') return;
  const n = takesOf(id);
  let take = Math.floor(Math.random() * n);
  if (n > 1 && take === lastTake.get(id)) take = (take + 1) % n;
  lastTake.set(id, take);
  const name = n > 1 ? `${id}-${1 + take}` : id;
  const buf = buffers.get(name);
  if (!buf) { void loadBuffer(name, sfxUrl(name)); return; }
  const vary = Math.random() - 0.5, tuned = TUNED.has(id);
  const rate = tuned ? inKey() : 1 + vary * 0.06;
  playBuffer(id, buf, (LEVEL[id] ?? 1) * (o.gain ?? 1) * (tuned ? 1 + vary * 0.15 : 1), (o.rate ?? 1) * rate, o.delay ?? 0);
}

/** The jingle playing (or about to), so the next level or a restart can fade it out. */
let playing: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** A level's end: the win or loss jingle, on the effects' channel; the music steps back while it plays. */
export function jingle(j: Jingle, delay = 0) {
  if (!ctx || level('sfx') <= 0) return;
  const buf = buffers.get(`jingle-${j}`);
  if (!buf) { void loadBuffer(`jingle-${j}`, sfxUrl(j)); return; }
  stopJingle(0.05);
  const p = playBuffer(`jingle-${j}`, buf, 1, inKey(), delay);
  if (!p) return;
  playing = p;
  p.src.addEventListener('ended', () => { if (playing === p) playing = null; });
  const t = ctx.currentTime + delay;
  duck.gain.cancelScheduledValues(ctx.currentTime);
  duck.gain.setValueAtTime(duck.gain.value, ctx.currentTime);
  duck.gain.setTargetAtTime(0.3, t, 0.05);
  duck.gain.setTargetAtTime(1, t + Math.max(0.2, buf.duration - 0.3), 0.3);
}

/**
 * Fades out the jingle, if one plays: the level is left (the next one, the overview) or played again. Its win or loss
 * belongs to the level that ended, not to the one coming. The music comes back up at once.
 */
export function stopJingle(fade = 0.2) {
  const p = playing;
  if (!ctx || !p) return;
  playing = null;
  const t = ctx.currentTime;
  p.gain.gain.cancelScheduledValues(t);
  p.gain.gain.setValueAtTime(p.gain.gain.value, t);
  p.gain.gain.linearRampToValueAtTime(0, t + fade);
  try { p.src.stop(t + fade + 0.02); } catch { /* not started or already stopped */ }
  duck.gain.cancelScheduledValues(t);
  duck.gain.setValueAtTime(duck.gain.value, t);
  duck.gain.setTargetAtTime(1, t, fade / 2);
}

/**
 * The win screen's stars and badges, each heard as it comes in (the timings of its stars and badges in win-dialog.css):
 * a sparkle per star, climbing a major chord, then for each badge a stamp with a ding on top (an octave higher for the
 * Optimal badge). reduced: the screen does not animate, so they follow each other quickly. Returns the way to stop
 * what is still to come (the screen was closed).
 */
export function winScreenSounds(stars: number, badges: { optimal: boolean; stacked: boolean }[], reduced: boolean): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const at = (s: number, f: () => void) => timers.push(setTimeout(f, s * 1000));
  const chord = [1, 1.26, 1.5]; // the key's own
  for (let k = 0; k < stars; k++) at(reduced ? k * 0.12 : 0.22 + k * 0.18, () => sfx('star', { rate: chord[k] ?? 1.5 })); // a star is fullest 0.12 s into its pop
  badges.forEach((b, k) => at(reduced ? 0.45 + k * 0.2 : b.stacked ? 1.69 : 1.19, () => { // where the stamp lands (stamp-ring)
    sfx('stamp');
    sfx('target', { rate: b.optimal ? 2 : 1.5, gain: 0.5 });
  }));
  return () => timers.forEach(clearTimeout);
}

// ---- music ----
/** A track ready to play: from memory, or an <audio> where it could not be decoded. `at`: its place in seconds. */
type Sound = { play(): void; stop(): void; playing(): boolean; at(): number };
type Player = { gain: GainNode; sound?: Sound; leaving?: ReturnType<typeof setTimeout> };
const players = new Map<Track, Player>();
const files = new Map<Track, Blob>(); // as fetched (3 MB each), so a track that comes back need not be fetched again
let decoding: Promise<void> = Promise.resolve();
let wanted: Track | null = null;
let current: Track | null = null;
const FADE = 1.2; // s

// Where each track goes on, in seconds: kept on the device, so a reload or the next visit does not start it over.
const PLACES_KEY = 'games.musicAt';
function places(): Partial<Record<Track, number>> {
  try {
    const s = JSON.parse(localStorage.getItem(PLACES_KEY) ?? 'null');
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  } catch { return {}; }
}
/** Keeps the place of a track that has played (one still loading keeps its old one). */
function keepPlace(t: Track) {
  const at = players.get(t)?.sound?.at();
  if (!at) return;
  try { localStorage.setItem(PLACES_KEY, JSON.stringify({ ...places(), [t]: Math.round(at * 100) / 100 })); } catch { /* storage unavailable */ }
}

function fadeIn(p: Player) {
  const t = ctx!.currentTime;
  p.gain.gain.cancelScheduledValues(t);
  p.gain.gain.setValueAtTime(p.gain.gain.value, t);
  p.gain.gain.linearRampToValueAtTime(1, t + FADE);
  p.sound?.play();
}

/** The music for the page shown: the menus' track or a game's; null for none. Changes with a crossfade. */
export function setMusic(t: Track | null) {
  wanted = t;
  syncMusic();
}

/**
 * Where the music in a decoded MP3 begins and ends, in seconds. The encoder puts silence before and after it (its "Info"
 * frame says how much), which some browsers cut off and some leave in: asked with the length this one made of it.
 */
export function loopOf(mp3: ArrayBuffer): (decoded: number) => { start: number; end: number } {
  const v = new DataView(mp3), RATE = 44100; // every track's (tools/audio/music/mix.mjs)
  for (let i = 0; i < Math.min(4096, v.byteLength - 144); i++) {
    const tag = v.getUint32(i);
    if (tag !== 0x496e666f && tag !== 0x58696e67) continue; // "Info", "Xing"
    if (v.getUint32(i + 4) !== 15) break; // a field is missing: the others are not where they are read below
    const delay = (v.getUint8(i + 141) << 4) | (v.getUint8(i + 142) >> 4), pad = ((v.getUint8(i + 142) & 15) << 8) | v.getUint8(i + 143);
    const length = (v.getUint32(i + 8) * 1152 - delay - pad) / RATE;
    if (!(length > 0)) break;
    return (decoded) => {
      const start = decoded - length > 0.02 ? (delay + 529) / RATE : 0; // 529: the decoder's own delay
      return { start, end: Math.min(decoded, start + length) };
    };
  }
  return (decoded) => ({ start: 0, end: decoded });
}

/** A track from memory: loops to the sample. */
function fromMemory(buf: AudioBuffer, loop: { start: number; end: number }, from: number, out: AudioNode): Sound {
  const c = ctx!, length = loop.end - loop.start, first = from > 0 && from < length ? from : 0;
  let src: AudioBufferSourceNode | null = null, since = 0;
  return {
    play() {
      if (src) return;
      src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = loop.start;
      src.loopEnd = loop.end;
      src.connect(out);
      src.start(0, loop.start + first);
      since = c.currentTime;
    },
    stop() {
      if (!src) return;
      src.stop();
      src.disconnect();
      try { src.buffer = null; } catch { /* the memory is freed later */ }
      src = null;
    },
    playing: () => !!src,
    at: () => (src ? (first + c.currentTime - since) % length : 0),
  };
}

/** A track as an <audio>, with a short gap at the loop: for a browser that could not decode it (too little memory, say). */
function fromElement(file: Blob, from: number, out: AudioNode): Promise<Sound> {
  const el = new Audio(), url = URL.createObjectURL(file);
  el.loop = true;
  el.preload = 'auto';
  ctx!.createMediaElementSource(el).connect(out);
  return new Promise((ok, no) => {
    el.addEventListener('error', () => { URL.revokeObjectURL(url); no(new Error('not playable')); }, { once: true });
    el.addEventListener('loadedmetadata', () => {
      if (from > 0 && from < el.duration) el.currentTime = from;
      ok({
        play: () => { void el.play().catch(() => { /* not allowed yet: tried again with the next touch */ }); },
        stop: () => { el.pause(); URL.revokeObjectURL(url); },
        playing: () => !el.paused,
        at: () => el.currentTime,
      });
    }, { once: true });
    el.src = url;
  });
}

/** Stops a track and lets go of its memory. */
function release(t: Track) {
  const p = players.get(t);
  if (!p) return;
  players.delete(t);
  clearTimeout(p.leaving);
  p.sound?.stop();
  p.gain.disconnect();
}

/** Makes a track ready and fades it in, unless it is no longer wanted by then (another page, music switched off). */
async function ready(t: Track, p: Player, file: Blob) {
  const left = () => {
    if (players.get(t) === p && current === t) return false;
    if (players.get(t) === p) release(t);
    return true;
  };
  // no more than two in memory: with one fading out and another before it still there, the older goes first
  while (!left() && [...players.values()].filter((q) => q.sound).length > 1) await new Promise((r) => setTimeout(r, 100));
  if (left()) return;
  let sound: Sound;
  try {
    const mp3 = await file.arrayBuffer();
    if (left()) return;
    const loop = loopOf(mp3); // read first: decoding takes the bytes away
    const buf = await ctx!.decodeAudioData(mp3);
    sound = fromMemory(buf, loop(buf.duration), Number(places()[t]), p.gain);
  } catch { sound = await fromElement(file, Number(places()[t]), p.gain); }
  if (left()) { sound.stop(); return; }
  p.sound = sound;
  fadeIn(p); // faded in only now: it may be in the middle of the song
}

function player(t: Track): Player {
  let p = players.get(t);
  if (p) return p;
  p = { gain: ctx!.createGain() };
  p.gain.gain.value = 0;
  p.gain.connect(musicBus);
  players.set(t, p);
  const mine = p, failed = () => { if (players.get(t) !== mine) return; release(t); if (current === t) current = null; };
  // the whole file: what an <audio> asks for, ranges, the service worker cannot keep for offline play
  const file = files.has(t) ? Promise.resolve(files.get(t)!) : fetch(`/audio/music/${MUSIC[t]}.mp3`).then((r) => (r.ok ? r.blob() : Promise.reject()));
  void file.then((f) => {
    files.set(t, f);
    decoding = decoding.then(() => ready(t, mine, f)).catch(failed);
  }, failed);
  return p;
}

function syncMusic() {
  if (!ctx || ctx.state === 'closed') return;
  // music switched off: nothing is fetched or decoded, and what was is let go
  const want = level('music') > 0 && !document.hidden ? wanted : null;
  if (want === current) {
    // the browser refused to play it (a swipe is no permission, a tap is): tried again with every touch
    const p = want && players.get(want);
    if (p && p.sound && !p.sound.playing()) fadeIn(p);
    return;
  }
  const t = ctx.currentTime;
  if (current) {
    keepPlace(current);
    const old = players.get(current);
    if (old) {
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setValueAtTime(old.gain.gain.value, t);
      old.gain.gain.linearRampToValueAtTime(0, t + FADE);
      const was = current;
      old.leaving = setTimeout(() => release(was), FADE * 1000 + 50);
    }
  }
  current = want;
  if (want) {
    const p = player(want);
    clearTimeout(p.leaving); // back before it had faded out
    if (p.sound) fadeIn(p); // else once it is ready
  }
}

/** What plays now, for tests and for looking into it from the console: the context, the music, the effects loaded. */
export function audioState() {
  const p = current ? players.get(current) : undefined;
  return {
    context: ctx?.state ?? 'none',
    music: current, musicPlaying: !!p?.sound?.playing(), musicTime: p?.sound?.at() ?? 0,
    tracks: [...players.keys()],
    loaded: [...buffers.values()].filter(Boolean).length, voices, recent: [...recent], jingle: !!playing,
  };
}

// ---- unlocking and the page's visibility ----
function unlock() {
  const c = setup();
  if (!c) return;
  if (c.state !== 'running') void c.resume().then(syncMusic, () => { /* still not allowed */ });
  if (!buffers.size) preload();
  syncMusic();
}

/**
 * Starts the music without a touch where the browser allows it. Only trying tells: a context of its own is made, and runs
 * or stays suspended. The app's own is made only then, so no effect waits in a suspended one to be heard later.
 */
function startAtOnce() {
  const Ctor = AC();
  if (!Ctor || ctx || level('music') <= 0) return;
  let probe: AudioContext;
  try { probe = new Ctor(); } catch { return; }
  let done = false;
  const look = () => {
    if (done || (probe.state !== 'running' && !ctx)) return;
    end();
    if (!ctx) unlock();
  };
  const end = () => { done = true; clearTimeout(timer); void probe.close().catch(() => { /* closed already */ }); };
  const timer = setTimeout(() => { if (!done) end(); }, 3000);
  probe.addEventListener('statechange', look);
  look();
}

let watching = false;
/** Starts listening for the first touch (sound is allowed from then on) and stops the sound while the page is hidden. */
export function watchAudio() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  if (import.meta.env.DEV) (window as any).audioState = audioState;
  for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) document.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      if (current) keepPlace(current);
      current = null;
      for (const t of [...players.keys()]) release(t); // a hidden page that holds little is less likely to be closed
      void ctx.suspend();
    } else void ctx.resume().then(syncMusic, () => { /* needs a touch again: unlock() does it */ });
  });
  window.addEventListener('pagehide', () => { if (current) keepPlace(current); }); // a reload
  document.addEventListener('click', uiClick, { capture: true });
  startAtOnce();
}

// ---- the interface ----
/**
 * The sound of a click on the interface: a link forward opens (rising), one of several choices is chosen, a switch goes
 * on (rising) or off (falling), any other button taps. Asked before the click has done its work: what is on goes off
 * (only a real checkbox has changed already). data-sfx="<id>" on the element or a parent chooses another, data-sfx="none"
 * none (the games' own buttons: their actions make their own sounds).
 */
export function uiSoundFor(target: EventTarget | null): Sfx | null {
  const el = target instanceof Element ? target.closest('button, a[href], [role="radio"], [role="menuitemradio"], [role="tab"], [role="switch"], summary, input[type="checkbox"], input[type="radio"]') : null;
  if (!el || (el as HTMLButtonElement).disabled) return null;
  const own = el.closest<HTMLElement>('[data-sfx]')?.dataset.sfx;
  if (own) return own === 'none' ? null : (own as Sfx);
  const role = el.getAttribute('role');
  if (role === 'radio' || role === 'menuitemradio' || role === 'tab') return 'choose';
  if (el instanceof HTMLInputElement) return el.type === 'radio' ? 'choose' : el.checked ? 'on' : 'off';
  const was = el.getAttribute(role === 'switch' || role === 'checkbox' ? 'aria-checked' : 'aria-pressed');
  if (was != null) return was === 'true' ? 'off' : 'on';
  if (el.tagName === 'SUMMARY') return (el.parentElement as HTMLDetailsElement | null)?.open ? 'close' : 'open';
  if (el instanceof HTMLAnchorElement) return 'open';
  return 'tap';
}

function uiClick(e: MouseEvent) {
  const s = uiSoundFor(e.target);
  if (s) sfx(s);
}

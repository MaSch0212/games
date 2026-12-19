// /sokoban/bench: how long the board takes to draw a frame on this device. A tool for comparing versions of the
// drawing code (run it before and after a change, on the same device), not a page for players: English only, linked
// from nowhere. Each scene is drawn in rounds of frames with the idle animation running; the median round counts.
// Glows and crates are each drawn directly, copied from canvases or from images (paint.js): which is faster differs by
// browser. COMBOS: each mode for both, and the glows drawn directly (as WebKit does) with crates from pictures.
import { A } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { parseLevel } from '../core/engine.js';
import { setDeco, defaultCrateMode, defaultGlowMode, picturesReady, pixelRatio, setCrateMode, setGlowMode } from '../game/paint.js';
import { createRenderer } from '../game/renderer.js';

const SCENES = [
  {
    name: 'showcase (every tile type, glowing boxes)',
    rows: [
      '#####D######',
      '#@ $ *  ~~~#',
      '# A a *B b #',
      '#x X y Y z #',
      '#Z I E 1 1 R',
      '#=_ p q r  #',
      '#k H % nse #',
      '#4 4 /\\ ^v #',
      '#: f F m O #',
      '############',
    ],
  },
  {
    name: 'level 534 (12 x 10, lasers and doors)',
    rows: ['############', '### ########', '# #I #######', '# # $  #D###', '#X@.    *###', '#  # U #.###', '# x $  $$  #', '#   #  #   #', '#      ..###', '############'],
  },
  {
    name: 'crates (12, four of them home)',
    rows: ['###########', '#@        #', '# $ $ $ $ #', '# * * * * #', '#         #', '# $ $ $ $ #', '# . . . . #', '# . . . . #', '###########'],
  },
];
const WARMUP = 30, ROUND = 120, ROUNDS = 5;
const COMBOS = [['direct', 'direct'], ['canvas', 'canvas'], ['image', 'image'], ['direct', 'canvas'], ['direct', 'image']];

type Result = { name: string; ms: number; min: number; max: number; size: string };

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export function BenchPage() {
  document.title = 'Board benchmark';
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement;
  const [results, setResults] = createSignal<Result[]>([]);
  const [running, setRunning] = createSignal(false);
  let renderer: ReturnType<typeof createRenderer> | null = null;
  let stopped = false;

  const device = () => [
    `devicePixelRatio ${window.devicePixelRatio}, drawn at ${pixelRatio()}`,
    `glows in this browser: ${defaultGlowMode}, crates: ${defaultCrateMode}`,
    `reduced motion ${matchMedia('(prefers-reduced-motion: reduce)').matches ? 'on (idle animation off)' : 'off'}`,
    navigator.userAgent,
  ];

  async function run() {
    if (!renderer || running()) return;
    setRunning(true);
    setResults([]);
    for (const [mode, crates] of COMBOS) for (const scene of SCENES) {
      setGlowMode(mode);
      setCrateMode(crates);
      const L = parseLevel(scene.rows);
      renderer.load(L, L.start, { intro: false });
      await nextFrame();
      renderer.bench(ROUND); // long enough for every step of the pulsing glows to get its picture
      await picturesReady(); // and its image
      renderer.bench(WARMUP);
      const rounds: number[] = [];
      for (let i = 0; i < ROUNDS; i++) {
        await nextFrame(); // let the page breathe between rounds
        if (stopped) return;
        rounds.push(renderer.bench(ROUND));
      }
      rounds.sort((a, b) => a - b);
      setResults((r) => [...r, { name: `${scene.name}, glows ${mode}, crates ${crates}`, ms: rounds[ROUNDS >> 1], min: rounds[0], max: rounds[ROUNDS - 1], size: `${canvas.width} x ${canvas.height} px` }]);
    }
    setGlowMode(defaultGlowMode);
    setCrateMode(defaultCrateMode);
    setRunning(false);
  }

  const report = () => [...results().map((r) => `${r.name}: ${r.ms.toFixed(2)} ms/frame (rounds ${r.min.toFixed(2)}-${r.max.toFixed(2)}, canvas ${r.size})`), ...device()].join('\n');

  onMount(() => {
    setDeco(null, null); // the plain tiles: no holiday looks here
    renderer = createRenderer(canvas, stage);
    setTimeout(run, 300); // after the first layout, so the board has its size
  });
  onCleanup(() => { stopped = true; setGlowMode(defaultGlowMode); setCrateMode(defaultCrateMode); renderer?.destroy(); });

  return (
    <main style={{ padding: '12px', display: 'flex', 'flex-direction': 'column', gap: '12px', 'align-items': 'center' }}>
      <h1 style={{ margin: 0, 'font-size': '1.3rem' }}>Board benchmark</h1>
      <p style={{ margin: 0, 'max-width': '40rem' }}>
        Milliseconds per frame, the browser's GPU work included ({ROUNDS} rounds of {ROUND} frames per scene, median).
        Lower is better; at 60 frames a second a frame may take 16.7 ms. Compare runs on the same device only. <A href="/sokoban/bench/solver">Solver benchmark</A>
      </p>
      <div ref={stage} style={{ width: 'min(100%, 720px)', height: '55vh', display: 'flex', 'align-items': 'center', 'justify-content': 'center', overflow: 'hidden' }}>
        <canvas ref={canvas} />
      </div>
      <Show when={results().length || running()}>
        <pre style={{ margin: 0, 'white-space': 'pre-wrap', 'max-width': '40rem', 'user-select': 'text' }}>{report()}{running() ? '\nrunning…' : ''}</pre>
      </Show>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="button" disabled={running()} onClick={run}>Run again</button>
        <button type="button" disabled={running() || !results().length} onClick={() => void navigator.clipboard?.writeText(report())}>Copy results</button>
      </div>
    </main>
  );
}

// One card's scene of the help: a small level (scenes.ts) on the game's own board, where a finger drags the blocks out.
// It plays in a loop while its card is shown; with reduced motion the level stands still.
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { calm } from '../../shared/motion';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import type { Happened, Lane, Move } from '../core/types';
import { hold } from './drag';
import { createRenderer } from './renderer';
import { movesOf, SCENES } from './scenes';
import './help.css';

const BEFORE = 700, CELL = 190, HOLD = 260, AFTER = 650, END = 1300; // ms

export function HelpScene(props: { id: string }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [finger, setFinger] = createSignal<{ x: number; y: number; down: boolean } | null>(null);
  onMount(() => {
    const s = SCENES[props.id]!, B = compile(s), r = createRenderer(canvas, stage, { max: 46, plain: true });
    let gone = false;
    const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
    const frames = (ms: number, step: (q: number) => void) => new Promise<void>((ok) => {
      const t0 = performance.now(), go = () => { if (gone) return ok(); const q = Math.min(1, (performance.now() - t0) / ms); step(q); if (q < 1) requestAnimationFrame(go); else ok(); };
      go();
    });
    r.load(B, start(B));
    onCleanup(() => { gone = true; r.destroy(); });
    if (calm()) return;

    /** The finger takes the block, goes along the way, and lets go (or has pushed it out). */
    async function play(S: ReturnType<typeof start>, m: Move) {
      const [b, p, dir] = m, h = hold(B, S, b)!, way = h.path(p).map((c): [number, number] => [c % B.W, Math.floor(c / B.W)]);
      if (dir !== undefined) { const [x, y] = way.at(-1)!; way.push([x + [0, 0.5, 0, -0.5][dir]!, y + [-0.5, 0, 0.5, 0][dir]!]); }
      const cells = B.blocks[b]!.cells, mx = cells.reduce((a, c) => a + (c % B.W), 0) / cells.length + 0.5, my = cells.reduce((a, c) => a + Math.floor(c / B.W), 0) / cells.length + 0.5;
      let at = way[0]!;
      const point = (down: boolean) => { const [x, y] = r.pointAt(at[0] + mx, at[1] + my); setFinger({ x, y, down }); };
      point(false);
      await wait(HOLD);
      if (gone) return S;
      const out = dir === undefined ? [] : (B.shapes[B.blocks[b]!.shape]!.lanes[p] ?? []).filter((l: Lane) => l.dir === dir).map((l: Lane) => l.exit);
      r.hold({ b, at: () => at, exits: () => (at === way.at(-1) || way.length < 3 ? out : []) });
      point(true);
      await frames(CELL * (way.length - 1), (q) => {
        const k = q * (way.length - 1), i = Math.min(way.length - 2, Math.floor(k)), [ax, ay] = way[i]!, [bx, by] = way[i + 1]!;
        at = q === 1 ? way.at(-1)! : [ax + (bx - ax) * (k - i), ay + (by - ay) * (k - i)];
        point(true);
        r.moved();
      });
      if (gone) return S;
      const ev: Happened = {}, T = apply(B, S, m, ev);
      r.show(T, m, ev);
      setFinger((f) => f && { ...f, down: false });
      await wait(HOLD);
      setFinger(null);
      return T;
    }
    void (async () => {
      while (!gone) {
        let S = start(B);
        r.load(B, S);
        await wait(BEFORE);
        for (const m of movesOf(s)) { if (gone) return; S = await play(S, m); await wait(AFTER); }
        await wait(END);
      }
    })();
  });
  return (
    <div class="escape-scene" ref={stage} aria-hidden="true">
      <canvas ref={canvas} />
      <Show when={finger()}>{(f) => <i class="escape-finger" data-down={f().down ? '' : undefined} style={{ left: `${f().x}px`, top: `${f().y}px` }} />}</Show>
    </div>
  );
}

// One card's scene of the help: a small level (scenes.ts) on the game's own board, where a finger drags the blocks out.
// Where a rule says that something does not work, the finger tries it: a red cross shows, and the block goes back.
// It plays in a loop while its card is shown; with reduced motion the level stands still.
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { calm } from '../../shared/motion';
import { compile } from '../core/board.js';
import { apply, movable, start } from '../core/play.js';
import type { Happened, Lane, Move } from '../core/types';
import { hold } from './drag';
import { createRenderer } from './renderer';
import { SCENES, stepsOf } from './scenes';
import './help.css';

const BEFORE = 700, CELL = 190, HOLD = 260, NO = 1100, PUSH = 0.12, AFTER = 650, END = 1300; // ms

export function HelpScene(props: { id: string }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [finger, setFinger] = createSignal<{ x: number; y: number; down: boolean } | null>(null), [refused, setRefused] = createSignal(false);
  onMount(() => {
    const s = SCENES[props.id]!, B = compile(s), r = createRenderer(canvas, stage, { max: 46 });
    let gone = false;
    const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
    const frames = (ms: number, step: (q: number) => void) => new Promise<void>((ok) => {
      const t0 = performance.now();
      let last = -1e9;
      const go = () => {
        if (gone) return ok();
        const now = performance.now(), q = Math.min(1, (now - t0) / ms);
        if (q === 1 || now - last > 14) { last = now; step(q); } // at most 60 a second, as the board
        if (q < 1) requestAnimationFrame(go); else ok();
      };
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
    /** The finger tries what does not work: the block gets as far as it can (one that is stuck not at all), a red cross, and back. */
    async function tryIt(S: ReturnType<typeof start>, [b, p, dir]: Move) {
      const stuck = !movable(B, S, b), way = (stuck ? [S.pos[b]!] : hold(B, S, b)!.path(p)).map((c): [number, number] => [c % B.W, Math.floor(c / B.W)]);
      const [ex, ey] = way.at(-1)!, dx = [0, 1, 0, -1][dir!]!, dy = [-1, 0, 1, 0][dir!]!, reach = stuck ? 0.6 : PUSH;
      way.push([ex + dx * reach, ey + dy * reach]);
      const cells = B.blocks[b]!.cells, mx = cells.reduce((a, c) => a + (c % B.W), 0) / cells.length + 0.5, my = cells.reduce((a, c) => a + Math.floor(c / B.W), 0) / cells.length + 0.5;
      let at = way[0]!;
      const point = (down: boolean) => { const [x, y] = r.pointAt(at[0] + mx, at[1] + my); setFinger({ x, y, down }); };
      const go = (path: [number, number][]) => frames(CELL * Math.max(1, path.length - 1), (q) => {
        const k = q * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), [ax, ay] = path[i]!, [bx, by] = path[i + 1]!;
        at = [ax + (bx - ax) * (k - i), ay + (by - ay) * (k - i)];
        point(true);
        if (!stuck) r.moved();
      });
      point(false);
      await wait(HOLD);
      if (gone) return;
      if (!stuck) r.hold({ b, at: () => at, exits: () => [] });
      await go(way);
      if (gone) return;
      if (stuck) r.refuse(b);
      setRefused(true);
      await wait(NO);
      if (gone) return;
      if (!stuck) { await go([...way].reverse()); if (gone) return; r.letGo(); }
      setRefused(false);
      setFinger((f) => f && { ...f, down: false });
      await wait(HOLD);
      setFinger(null);
    }
    void (async () => {
      while (!gone) {
        let S = start(B);
        r.load(B, S);
        await wait(BEFORE);
        for (const { move, no } of stepsOf(s)) { if (gone) return; if (no) await tryIt(S, move); else S = await play(S, move); await wait(AFTER); }
        await wait(END);
      }
    })();
  });
  return (
    <div class="escape-scene" ref={stage} aria-hidden="true">
      <canvas ref={canvas} />
      <Show when={finger()}>{(f) => <i class="escape-finger" data-down={f().down ? '' : undefined} style={{ left: `${f().x}px`, top: `${f().y}px` }} />}</Show>
      <Show when={refused()}><span class="ui-help-no"><Icon name="x" /></span></Show>
    </div>
  );
}

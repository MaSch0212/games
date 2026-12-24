// The tutorial's scenes: each feature is shown on a tiny level, played by the real rules and drawn by the real board
// (renderer.js), a move every so often, over and over. A refused move shows as in the game: a bump, or the laser's
// zap, and a red cross in the corner until the scene goes on, so nobody takes it for something that works. With reduced motion, the level stands still at its start.
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { DIR_LIST, laserRefusal, parseLevel, step } from '../core/engine.js';
import { drawIllustration } from './paint.js';
import { createRenderer, reducedMotion } from './renderer.js';
import './tutorial.css';

export type Scene = { rows: string[]; moves: string };

/**
 * Per feature, its rules: a card each, each with its own tiny level (the characters of tools/levels/DESIGN.md) and the
 * moves played on it (u d l r; a capital letter for a pull, with a magnet), which show that one rule and nothing else.
 * Rule k's text is `f.<feature>.r<k + 1>` in strings.ts.
 */
export const RULES: Record<string, Scene[]> = {
  basic: [
    { rows: ['#######', '#@ $ .#', '#######'], moves: 'rrr' }, // Push every box onto a target.
    { rows: ['#######', '#@$$..#', '#######'], moves: 'rr' }, // Only one box at a time: two in a row don't budge.
    { rows: ['#######', '#.$@  #', '#######'], moves: 'rr' }, // You can only push, never pull.
  ],
  color: [
    { rows: ['#######', '#@A a #', '#######'], moves: 'rr' }, // A coloured box counts only on a ring of its colour.
  ],
  ice: [
    { rows: ['########', '#@$~~~.#', '########'], moves: 'r' }, // A box pushed onto ice slides until something stops it.
    { rows: ['#######', '#@~~~ *#', '#######'], moves: 'r' }, // You slide on ice too.
  ],
  arrow: [
    { rows: ['#######', '#@ > *#', '#######'], moves: 'rrr' }, // A gate opens only the arrow's way.
    { rows: ['#######', '#* >@ #', '#######'], moves: 'l' }, // You can't go back through it.
    { rows: ['#####', '# @ #', '#*> #', '#####'], moves: 'd' }, // Its rails keep you from crossing it sideways.
    { rows: ['######', '#.>$@#', '######'], moves: 'l' }, // Boxes follow the arrows too.
  ],
  tele: [
    { rows: ['#########', '#@1  1 *#', '#########'], moves: 'rr' }, // Step onto a teleporter to jump to its twin.
    { rows: ['#########', '#@$1  1*#', '#########'], moves: 'r' }, // Boxes don't teleport: they stay where they are pushed.
  ],
  hole: [
    { rows: ['######', '#@O *#', '######'], moves: 'r' }, // You can't walk over a hole.
    { rows: ['#######', '#@$O *#', '#######'], moves: 'rrr' }, // Push a box in: it fills the hole, and you can cross.
  ],
  door: [
    { rows: ['#######', '#@X x*#', '#######'], moves: 'r' }, // A door is shut while its plate is empty.
    { rows: ['######', '#@ $x#', '##X###', '#  * #', '######'], moves: 'rrldd' }, // A box on the plate keeps the door open.
    { rows: ['#####', '#@x #', '##X##', '#*  #', '#####'], moves: 'rdd' }, // You can hold a plate yourself: stand on it and walk through.
  ],
  fence: [
    { rows: ['#######', '#@ = *#', '#######'], moves: 'rrr' }, // You can climb over steps.
    { rows: ['#######', '#@$= *#', '#######'], moves: 'r' }, // Boxes can't be pushed up them.
  ],
  laser: [
    { rows: ['#####', '# @ #', 'R   #', '#  *#', '#####'], moves: 'd' }, // You can't step into a laser beam.
    { rows: ['#######', '# @   #', '# $   #', 'R     #', '#    *#', '#######'], moves: 'drdd' }, // A box blocks the beam: walk through its shadow.
  ],
  sticky: [
    { rows: ['#######', '#@ $_ #', '#######'], moves: 'rrr' }, // A box on a green target is glued there for good.
  ],
  invdoor: [
    { rows: ['#####', '#@$x#', '##I##', '# * #', '#####'], moves: 'rd' }, // This door is open only while its plate is empty.
  ],
  alldoor: [
    { rows: ['######', '#@$x #', '# $x #', '##E###', '#  * #', '######'], moves: 'rd' }, // One plate is not enough: this door needs all of its colour.
    { rows: ['######', '#@$x #', '# $x #', '##E###', '#  * #', '######'], moves: 'rldrdd' }, // With every plate held, it opens.
  ],
  paint: [
    { rows: ['#######', '#@$p a#', '#######'], moves: 'rrr' }, // A box pushed over a paint splash takes its colour.
  ],
  key: [
    { rows: ['########', '#@kH  *#', '########'], moves: 'rrrr' }, // Pick up a key: it opens one lock for good.
    { rows: ['#######', '#@H k*#', '#######'], moves: 'r' }, // Without a key, a lock stops you.
    { rows: ['#######', '#@$k *#', '#######'], moves: 'r' }, // Boxes can't be pushed onto a key or into a lock.
  ],
  exit: [
    { rows: ['#######', '#@$. %#', '#     #', '#######'], moves: 'rdrrru' }, // With every box home, walk out through the exit.
  ],
  belt: [
    { rows: ['########', '#@$eee.#', '########'], moves: 'r' }, // A belt carries a box along.
    { rows: ['#######', '#@eee *#', '#######'], moves: 'r' }, // It carries you too.
    { rows: ['########', '#@eee$.#', '########'], moves: 'rl' }, // Standing on a belt, you can't step back against it.
    { rows: ['########', '#.eee$@#', '########'], moves: 'l' }, // Boxes can't be pushed onto a belt against it.
  ],
  deflect: [
    { rows: ['######', '#@$ \\#', '#   .#', '######'], moves: 'rr' }, // A deflector turns a box a quarter, and it moves on.
    { rows: ['######', '#@  \\#', '#*   #', '######'], moves: 'rrr' }, // It turns you too.
  ],
  btele: [
    { rows: ['#########', '#@$4  4.#', '#########'], moves: 'r' }, // A box pushed onto a pad appears on its twin.
    { rows: ['########', '#@4  4*#', '########'], moves: 'rrr' }, // You just walk over pads.
  ],
  pull: [
    { rows: ['#######', '#$@m .#', '#     #', '#######'], moves: 'rlR' }, // A magnet lets you pull a box once: turn on Pull (Shift or P) and step away.
  ],
  latch: [
    { rows: ['#####', '#@f #', '##X##', '#  *#', '#####'], moves: 'rrldd' }, // Pressed once, this plate stays pressed for good.
  ],
  crumble: [
    { rows: ['######', '#@: *#', '######'], moves: 'rrl' }, // Crumbling floor holds you once, then it is a hole.
    { rows: ['#######', '#@$: .#', '#######'], moves: 'rrr' }, // A box doesn't break it: only you do, by walking off it.
    { rows: ['########', '#@:  $ #', '#*     #', '########'], moves: 'rrdrrrulll' }, // Once it is a hole, a box pushed in fills it.
  ],
};

const STEP_MS = 620; // between moves
const REST_MS = 1600; // after the last move, before it starts over
const DIR: Record<string, string> = { u: 'up', d: 'down', l: 'left', r: 'right' };

/** A rule's scene, playing while `active()` (its card is the one shown); the stage keeps its size either way. */
export function TutorialScene(props: { id: string; scene?: Scene; active: () => boolean }) {
  const scene = props.scene;
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [refused, setRefused] = createSignal(false);
  if (!scene) return <canvas ref={(c) => drawIllustration(c, props.id)} />; // no scene: the still picture
  onMount(() => {
    let r: ReturnType<typeof createRenderer> | null = null, timer = 0;
    const L = parseLevel(scene.rows);
    let S = L.start, k = 0;
    const restart = () => { S = L.start; k = 0; setRefused(false); r!.load(L, S, { intro: false }); };
    const tick = () => {
      if (!r) return;
      if (k >= scene.moves.length) { restart(); timer = window.setTimeout(tick, STEP_MS); return; }
      const ch = scene.moves[k++], pull = ch !== ch.toLowerCase(), dir = DIR[ch.toLowerCase()], di = DIR_LIST.indexOf(dir);
      const res = step(L, S, di + (pull ? 4 : 0));
      setRefused(!res);
      if (res) { S = res.state; r.show(S, res.ev, dir); }
      else { const why = laserRefusal(L, S, di); if (why) r.zap(dir, why); else r.bump(dir); }
      timer = window.setTimeout(tick, k >= scene.moves.length ? REST_MS : STEP_MS);
    };
    const stop = () => { clearTimeout(timer); r?.destroy(); r = null; };
    // a card not shown runs nothing: the board is made when it shows, from the start, and dropped when it goes
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, { plain: true });
      restart();
      if (!reducedMotion) timer = window.setTimeout(tick, STEP_MS);
    });
    onCleanup(stop);
  });
  return <div ref={stage} class="crates-tut-stage"><canvas ref={canvas} /><Show when={refused()}><span class="crates-tut-no"><Icon name="x" /></span></Show></div>;
}

// The tutorial's scenes: each feature is shown on a tiny level, played by the real rules and drawn by the real board
// (renderer.js), a move every so often, over and over. A refused move shows as in the game: a bump, or the laser's
// zap. With reduced motion, the level stands still at its start.
import { createEffect, onCleanup, onMount } from 'solid-js';
import { DIR_LIST, laserRefusal, parseLevel, step } from '../core/engine.js';
import { drawIllustration } from './paint.js';
import { createRenderer, reducedMotion } from './renderer.js';

type Scene = { rows: string[]; moves: string };

/**
 * Per feature: the level (the characters of tools/levels/DESIGN.md) and the moves played on it: u d l r, a capital
 * letter for a pull (with a magnet).
 */
export const SCENES: Record<string, Scene> = {
  // a box onto its dot; then a push into two boxes in a row goes nowhere, and stepping away does not pull
  basic: { rows: ['#######', '#@ $.*#', '#######'], moves: 'rrrl' },
  color: { rows: ['#########', '#a A@B b#', '#########'], moves: 'llrrrr' },
  ice: { rows: ['########', '#@$~~~.#', '########'], moves: 'rr' },
  // in through the gate, and no way back
  arrow: { rows: ['#######', '#@ > *#', '#######'], moves: 'rrrll' },
  // the box stays on the teleporter; the player, pushed onto it, jumps to its twin
  tele: { rows: ['##########', '#@$1  1 *#', '##########'], moves: 'rrr' },
  hole: { rows: ['########', '#@$O $.#', '########'], moves: 'rrrr' },
  // the shut door stops the player; a box on the plate opens it
  door: { rows: ['######', '#@ $x#', '##X###', '#  * #', '######'], moves: 'rdrldd' },
  // the box cannot go up the step; the player climbs over it
  fence: { rows: ['#######', '#@$= *#', '#  =  #', '#######'], moves: 'rdrrr' },
  // the beam stops the player; a box pushed into it casts a shadow to walk through
  laser: { rows: ['#######', '# @   #', '# $   #', 'R     #', '#    *#', '#######'], moves: 'rdduldrdd' },
  // the box sticks: it will not move on
  sticky: { rows: ['#######', '#@ $_ #', '#######'], moves: 'rrr' },
  invdoor: { rows: ['#####', '#@$x#', '##I##', '# * #', '#####'], moves: 'rd' },
  // one plate is not enough: the door stays shut on the second box; with both held it opens
  alldoor: { rows: ['######', '#@$x #', '# $x #', '##E###', '#  * #', '######'], moves: 'rdldrdd' },
  paint: { rows: ['#######', '#@$p a#', '#######'], moves: 'rrr' },
  key: { rows: ['########', '#@kH  *#', '########'], moves: 'rrrr' },
  exit: { rows: ['#######', '#@$. %#', '#     #', '#######'], moves: 'rdrrru' },
  // the belt carries the box, then the player; stepping back against it does not work
  belt: { rows: ['########', '#@$eee.#', '########'], moves: 'rrl' },
  deflect: { rows: ['######', '#@$ \\#', '#   .#', '######'], moves: 'rr' },
  btele: { rows: ['#########', '#@$4  4.#', '#########'], moves: 'rrrrr' },
  // a box in a corner: pulled out once with the magnet, then pushed home
  pull: { rows: ['#######', '#$@m .#', '#     #', '#######'], moves: 'rlRdllurrr' },
  latch: { rows: ['#####', '#@f #', '##X##', '#  *#', '#####'], moves: 'rrldd' },
  // the floor falls away behind the player: no way back
  crumble: { rows: ['######', '#@: *#', '######'], moves: 'rrl' },
};

const STEP_MS = 620; // between moves
const REST_MS = 1600; // after the last move, before it starts over
const DIR: Record<string, string> = { u: 'up', d: 'down', l: 'left', r: 'right' };

/** A feature's scene, playing while `active()` (its card is the one shown); the stage keeps its size either way. */
export function TutorialScene(props: { id: string; active: () => boolean }) {
  const scene = SCENES[props.id];
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  if (!scene) return <canvas ref={(c) => drawIllustration(c, props.id)} />; // no scene: the still picture
  onMount(() => {
    let r: ReturnType<typeof createRenderer> | null = null, timer = 0;
    const L = parseLevel(scene.rows);
    let S = L.start, k = 0;
    const restart = () => { S = L.start; k = 0; r!.load(L, S, { intro: false }); };
    const tick = () => {
      if (!r) return;
      if (k >= scene.moves.length) { restart(); timer = window.setTimeout(tick, STEP_MS); return; }
      const ch = scene.moves[k++], pull = ch !== ch.toLowerCase(), dir = DIR[ch.toLowerCase()], di = DIR_LIST.indexOf(dir);
      const res = step(L, S, di + (pull ? 4 : 0));
      if (res) { S = res.state; r.show(S, res.ev, dir); }
      else { const why = laserRefusal(L, S, di); if (why) r.zap(dir, why); else r.bump(dir); }
      timer = window.setTimeout(tick, k >= scene.moves.length ? REST_MS : STEP_MS);
    };
    const stop = () => { clearTimeout(timer); r?.destroy(); r = null; };
    // a card not shown runs nothing: the board is made when it shows, from the start, and dropped when it goes
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage);
      restart();
      if (!reducedMotion) timer = window.setTimeout(tick, STEP_MS);
    });
    onCleanup(stop);
  });
  return <div ref={stage} class="tut-stage"><canvas ref={canvas} /></div>;
}

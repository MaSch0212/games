// The level editor (/crates/editor and /crates/editor/<id>): a level is drawn with the game's own tiles, checked with the solver and shown its best
// solution. Everything round the board, saving, playing and sharing is the shared frame's (shared/edit/). The room has no
// size to set: it grows where one draws outside it and shrinks when its edge becomes wall (tiles.ts draw).
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show, untrack } from 'solid-js';
import { useEditor, type EditStore } from '../../shared/edit/editor';
import { EditFrame } from '../../shared/edit/EditFrame';
import { EditRoute } from '../../shared/edit/EditRoute';
import { GenerateDialog } from '../../shared/edit/GenerateDialog';
import type { HowCard } from '../../shared/edit/HowTo';
import type { EditResult } from '../../shared/edit/Problems';
import type { Solution as Player } from '../../shared/edit/SolutionPlayer';
import { strokes, type Press } from '../../shared/edit/strokes';
import type { ToolGroup } from '../../shared/edit/ToolSheet';
import { playLayout, type Layout } from '../../shared/layout';
import { calm } from '../../shared/motion';
import { usePageClass } from '../../shared/page';
import type { Room } from '../../shared/play/room';
import { theme } from '../../shared/theme';
import { DIR_LIST, parseLevel, step } from '../core/engine.js';
import { pixelRatio, setDeco } from '../game/paint.js';
import { createRenderer } from '../game/renderer.js';
import { t, tr } from '../i18n';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { generateRaw, settingsFor } from '../state/endless';
import { isKnownLayout } from '../state/known';
import { mine } from '../state/mine';
import { editorGen } from '../state/editor-gen';
import { choices, tiers } from '../ui/features';
import { DrawScene, ZoomScene } from './HowScenes';
import { levelPicture, tileSwatches } from './pictures';
import { draw, drawable, emptyRoom, GROUPS, MAX_H, MAX_W, squared, tileName, TILES, trimmed } from './tiles';
import { between, cellAt, fitView, heldIn, onTheWay, zoomAt, type Area, type View } from './view';
import './editor.css';

const CHECK_AFTER = 500, REFIT = 220; // ms: from the last change to its check; for the room to find its place again
const BACK = () => ({ href: '/crates#workshop', label: t('tabWorkshop') });

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  return <EditRoute back={BACK()} has={(id) => !!mine.find(id)}>{(id, made) => <Editor id={id} made={made} />}</EditRoute>;
}

const counted = (one: string, many: string, n: string) => (n === '1' ? t(one) : t(many, { n }));
/** The engine's complaints, in the player's words. */
export function problemText(error: string): string {
  let m: RegExpMatchArray | null;
  if (error === 'no player') return t('err.noPlayer');
  if (error === 'no targets') return t('err.noTargets');
  if (error === 'already solved') return t('err.solved');
  if (error === 'the player starts in a laser beam') return t('err.beam');
  if (/teleporter \d needs exactly 2 tiles/.test(error)) return t('err.tele');
  if (/form a loop/.test(error)) return t('err.loop');
  const sums = (targets: string, boxes: string) => ({ t: counted('err.target', 'err.targets', targets), b: counted('err.box', 'err.boxes', boxes) });
  if ((m = error.match(/^colour (\d): (\d+) targets but (\d+) boxes/))) return t('err.colour', { c: m[1] === '0' ? t('col.0') : t('box.' + m[1]), ...sums(m[2], m[3]) });
  if ((m = error.match(/^(\d+) targets but (\d+) boxes/))) return t('err.few', sums(m[1], m[2]));
  return error;
}

const known = (rows: string[]) => { const r = knownCheck(rows); return r && stored(r); };
const store: EditStore<string[]> = {
  find: (id) => { const l = mine.find(id); return l && { name: l.name, level: squared(l.rows), shared: !!l.publishedAt }; },
  create: (name, rows) => mine.create(name, rows, known(rows)).id,
  update(id, name, rows) {
    mine.update(id, name, rows);
    const c = known(rows);
    if (c) mine.setCheck(id, rows, c);
  },
  copy: (id, name) => { const l = mine.find(id)!; return mine.create(name, l.rows, l.check, l.copied).id; },
  publish: (id, author) => mine.publish(id, author),
};

// ---- the tools: made once, so that a tile is not drawn anew and keeps the focus ----
const GROUP = Object.fromEntries(GROUPS.map((g): [string, ToolGroup] => [g.id, {
  id: g.id, name: t('ed.' + g.id), columns: g.columns, tools: g.tiles.map((ch) => ({ id: ch, name: tileName(ch), picture: () => tileSwatches(TILES).get(ch) ?? ch })),
}]));
const inOrder = (ids: string) => ids.split(' ').map((id) => GROUP[id]);
const SHEET = inOrder('gBasics gColours gFloors gMoving gDoors gTeleporters gItems'), BELOW = inOrder('gBasics gColours gFloors gItems gMoving gDoors gTeleporters'), SIDE = inOrder('gBasics gFloors gColours gMoving gDoors gTeleporters gItems');
/** What fits beside each other differs. */
const ORDER: Record<Layout, ToolGroup[]> = { phone: SHEET, 'phone-side': SHEET, tablet: BELOW, 'tablet-side': SIDE, desktop: SIDE };
const FIRST = ['#', '$', '.', '@', '~', 'x'];

type Solution = { path: number[]; states: any[]; evs: any[] };

function Editor(props: { id?: string; made: (id: string) => void }) {
  const ed = useEditor<string[]>({ path: '/crates', id: props.id, made: props.made, store, blank: emptyRoom });
  const rows = ed.level;
  // made from a level the player did not build from scratch: its best solution is never shown (it would give away the
  // original's); copies from before the mark existed are recognised by their layout
  const copied = () => { const id = ed.id(); return !!id && !!mine.find(id)?.copied; };
  if (props.id && !copied()) {
    const id = props.id;
    void isKnownLayout(mine.find(id)!.rows).then((is) => { if (is) mine.markCopied(id); });
  }

  const [tool, setTool] = createSignal('#');
  const [message, setMessage] = createSignal<string | null>(null);
  const [solution, setSolution] = createSignal<Solution | null>(null), [at, setAt] = createSignal(0);
  const draws = () => !ed.shared() && !solution();

  // ---- where the room lies ----
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, over!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  /** the ground's cell each layout starts at (view.ts): a room that grew at its left starts further left */
  const origins = new WeakMap<string[], { x: number; y: number }>();
  const origin = (r: string[]) => origins.get(r) ?? { x: 0, y: 0 };
  const cells = () => { const r = untrack(rows); return { ...origin(r), w: r[0].length, h: r.length }; };
  let view: View = { tile: 32, x: 0, y: 0 }, wanted = 32, room: Room = { top: 0, right: 0, bottom: 0, left: 0 };
  /** the player has not zoomed or moved it: it keeps itself in the middle */
  let fitted = true, still = 0;
  const area = (): Area => ({ left: room.left, top: room.top, width: Math.max(1, stage.clientWidth - room.left - room.right), height: Math.max(1, stage.clientHeight - room.top - room.bottom) });
  const fit = () => {
    const c = cells(), free = untrack(draws) ? drawable(untrack(rows)) : null;
    return fitView(c, area(), { x: !!free && free.x[1] >= c.w, y: !!free && free.y[1] >= c.h });
  };
  const [hover, setHover] = createSignal<{ x: number; y: number } | null>(null);
  const put = (v: View) => { view = v; renderer?.place(); drawOver(); };
  let turning = 0;
  /** Many moves of the fingers come in one frame. */
  const soon = () => { turning ||= requestAnimationFrame(() => { turning = 0; put(view); }); };
  /** The room back in the middle, unless the player put it somewhere. */
  function settle(slowly = false) {
    cancelAnimationFrame(still);
    if (!stage) return;
    if (!fitted) { put(heldIn(view, cells(), area())); return; }
    const from = view, to = fit(), since = performance.now();
    wanted = to.tile;
    if (!slowly || calm() || (from.tile === to.tile && from.x === to.x && from.y === to.y)) { put(to); return; }
    const go = () => { const p = (performance.now() - since) / REFIT; put(onTheWay(from, to, p)); if (p < 1) still = requestAnimationFrame(go); };
    go();
  }
  onCleanup(() => { cancelAnimationFrame(still); cancelAnimationFrame(turning); });

  // ---- the board and, over it, the lines, the dots and the cell under the mouse ----
  function drawOver() {
    if (!over) return;
    const dpr = pixelRatio(), W = stage.clientWidth, H = stage.clientHeight, w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (over.width !== w || over.height !== h) { over.width = w; over.height = h; }
    const g = over.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!untrack(draws)) return;
    const { tile } = view, c = cells(), X = (x: number) => view.x + x * tile, Y = (y: number) => view.y + y * tile;
    g.strokeStyle = untrack(theme) === 'light' ? 'rgba(40, 50, 80, 0.16)' : 'rgba(190, 205, 240, 0.2)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = c.x + 1; x < c.x + c.w; x++) { g.moveTo(X(x), Y(c.y)); g.lineTo(X(x), Y(c.y + c.h)); }
    for (let y = c.y + 1; y < c.y + c.h; y++) { g.moveTo(X(c.x), Y(y)); g.lineTo(X(c.x + c.w), Y(y)); }
    g.stroke();
    // a dot at each corner of the cells one can still draw on
    const to = drawable(untrack(rows));
    g.fillStyle = untrack(theme) === 'light' ? 'rgba(90, 98, 117, 0.42)' : 'rgba(190, 205, 240, 0.34)';
    g.beginPath();
    const dot = Math.max(1.5, Math.min(2, tile * 0.05)), first = cellAt(view, 0, 0), last = cellAt(view, W, H);
    for (let y = Math.max(c.y + to.y[0], first.y); y <= Math.min(c.y + to.y[1], last.y) + 1; y++) for (let x = Math.max(c.x + to.x[0], first.x); x <= Math.min(c.x + to.x[1], last.x) + 1; x++) {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) continue;
      g.moveTo(X(x) + dot, Y(y)); g.arc(X(x), Y(y), dot, 0, Math.PI * 2);
    }
    g.fill();
    const over1 = untrack(hover);
    if (!over1 || !can(over1)) return;
    g.fillStyle = 'rgba(255, 181, 71, 0.18)'; g.strokeStyle = '#ffb547'; g.lineWidth = Math.max(2, Math.min(3, tile * 0.04));
    g.beginPath();
    g.roundRect(X(over1.x) + 1, Y(over1.y) + 1, tile - 2, tile - 2, 4);
    g.fill(); g.stroke();
  }
  /** Whether something can be drawn on this cell of the ground. */
  const can = (p: { x: number; y: number }) => {
    const c = cells(), to = drawable(untrack(rows)), x = p.x - c.x, y = p.y - c.y;
    return (x >= 0 && y >= 0 && x < c.w && y < c.h) || (x >= to.x[0] && x <= to.x[1] && y >= to.y[0] && y <= to.y[1]);
  };
  function showBoard() {
    if (!renderer) return;
    const L = parseLevel(untrack(rows));
    renderer.load(L, L.start, { intro: false, all: true });
    drawOver();
  }

  // ---- drawing: one stroke (press, drag, release) is one step of the history ----
  let stroke: { tool: string; last: { x: number; y: number }; grows: boolean; size: string } | null = null;
  const [size, setSize] = createSignal<{ x: number; y: number; text: string } | null>(null);
  function drawOn(p: { x: number; y: number }) {
    const now = rows(), o = origin(now), x = p.x - o.x, y = p.y - o.y;
    if (!stroke!.grows && now[y]?.[x] === undefined) return;
    const made = draw(now, x, y, stroke!.tool);
    if (!made) { setMessage(t('ed.largest', { w: MAX_W, h: MAX_H })); return; }
    if (made.rows === now) return;
    origins.set(made.rows, { x: o.x - made.left, y: o.y - made.top });
    ed.history.draw(made.rows);
  }
  function drawTo(p: Press) {
    const to = cellAt(view, p.x, p.y);
    for (const c of between(stroke!.last, to)) drawOn(c);
    stroke!.last = to;
    sayAt(p);
  }
  /** How large the room is, once this stroke has changed it. */
  function sayAt(p: Press) {
    const c = cells(), text = `${c.w} × ${c.h}`;
    if (text !== stroke!.size || size()) setSize({ x: p.x, y: p.y, text });
  }
  const done = () => { stroke = null; setSize(null); settle(true); };

  // ---- checking ----
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(rows()) ?? null);
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(rows, (r) => {
    clearTimeout(checkTimer);
    const before = knownCheck(r);
    setResult(before ?? null);
    if (before) return;
    checkTimer = setTimeout(() => {
      void check(r, { replace: true }).then((res) => {
        if (!res) return;
        if (rows() === r) setResult(res);
        // the saved layout learns its result too, even when it was saved before the check was done
        const id = ed.id();
        if (id && !ed.shared()) mine.setCheck(id, r, stored(res));
      });
    }, CHECK_AFTER);
  }));
  onCleanup(() => clearTimeout(checkTimer));
  const solvable = () => result()?.status === 'ok';
  // playable by its author, also without a solution (to try things out); not while it is incomplete
  const complete = createMemo(() => result()?.status !== 'invalid' && parseLevel(rows()).errors.length === 0);
  const said = createMemo((): EditResult => {
    const r = result();
    if (!r) return { state: 'busy' };
    if (r.status === 'ok') return { state: 'ok', text: r.par === 1 ? t('st.ok1') : t('st.ok', { n: r.par }), short: r.par === 1 ? t('moves1') : t('st.okShort', { n: r.par }), tier: r.tier, tierName: tr('label.', r.label) };
    if (r.status === 'invalid') return { state: 'bad', problems: r.errors.map(problemText) };
    return { state: 'bad', text: t('st.' + r.status), problems: [t('why.' + r.status), t('checkNote')] };
  });

  // ---- its best solution ----
  async function showSolution() {
    if (copied()) { setMessage(t('solutionCopied')); return; }
    const r = rows(), res = await check(r);
    if (!res || rows() !== r) return;
    setResult(res);
    if (res.status !== 'ok') return;
    const L = parseLevel(r), states = [L.start], evs: any[] = [];
    for (const di of res.path) {
      const s = step(L, states[states.length - 1], di);
      if (!s) break;
      states.push(s.state);
      evs.push(s.ev);
    }
    setHover(null);
    setAt(0);
    setSolution({ path: res.path, states, evs });
  }
  function goTo(k: number) {
    const s = solution(), cur = at();
    if (!s || !renderer || k === cur) return;
    if (k === cur + 1) renderer.show(s.states[k], s.evs[cur], DIR_LIST[s.path[cur] & 3]);
    else if (k === cur - 1) renderer.show(s.states[k]);
    else renderer.load(parseLevel(rows()), s.states[k], { intro: false, all: true });
    setAt(k);
  }
  const player = (): Player | null => {
    const s = solution();
    if (!s) return null;
    const pushes = s.evs.slice(0, at()).filter((e) => e.push).length;
    return { moves: s.path.length, at: at(), onAt: goTo, detail: pushes === 1 ? t('solutionPushes1') : t('solutionPushes', { n: pushes }), pace: 260, onClose: () => setSolution(null) };
  };

  // ---- the page ----
  createEffect(on(rows, () => { showBoard(); if (!stroke) settle(true); }, { defer: true }));
  createEffect(on(draws, () => { setHover(null); fitted = true; showBoard(); settle(); }, { defer: true }));
  createEffect(on([hover, theme], drawOver, { defer: true }));

  onMount(() => {
    setDeco(null, null); // the plain tiles: no holiday looks here
    renderer = createRenderer(canvas, stage, { view: () => { const o = origin(untrack(rows)); return { tile: view.tile, x: view.x + o.x * view.tile, y: view.y + o.y * view.tile }; } });
    view = fit();
    showBoard();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => settle());
    observer?.observe(stage);
    const moved = () => { cancelAnimationFrame(still); fitted = false; };
    const stop = strokes(stage, {
      down(p) {
        if (!draws()) return 'move';
        cancelAnimationFrame(still);
        const c = cells();
        // the right button and the pen's other end only take away what is there
        stroke = { tool: p.erase ? ' ' : tool(), last: cellAt(view, p.x, p.y), grows: !p.erase, size: `${c.w} × ${c.h}` };
        setHover(null);
        drawOn(stroke.last);
        sayAt(p);
        return 'draw';
      },
      move: (p) => { if (stroke && stroke.tool !== '@') drawTo(p); },
      up: () => { ed.history.end(); done(); },
      cancel: () => { ed.history.cancel(); done(); },
      pan(dx, dy) { moved(); view = heldIn({ ...view, x: view.x + dx, y: view.y + dy }, cells(), area()); soon(); },
      zoom(x, y, factor) {
        moved();
        const least = fit().tile, z = zoomAt(view, x, y, factor, least, wanted);
        wanted = z.wanted;
        if (z.view.tile <= least) { fitted = true; view = fit(); } else view = heldIn(z.view, cells(), area());
        soon();
      },
      hover: (p) => setHover((old) => {
        const now = p && draws() ? cellAt(view, p.x, p.y) : null;
        return now && old && now.x === old.x && now.y === old.y ? old : now;
      }),
    });
    onCleanup(() => { stop(); observer?.disconnect(); renderer?.destroy(); });
  });

  // ---- a level made by the generator (core/endless-gen.js), or none at all ----
  const [generating, setGenerating] = createSignal(false);
  const replace = (next: string[]) => { fitted = true; ed.history.commit(next); };
  const cards: HowCard[] = [{ scene: () => <DrawScene />, text: t('how.draw') }, { scene: () => <ZoomScene />, text: t('how.zoom') }];
  return (
    <EditFrame game="crates" back={BACK()} editor={ed} result={said()} groups={ORDER[playLayout()]} tool={tool()} onTool={setTool} eraser=" " toolsTitle={t('ed.all')} first={FIRST}
      play={!complete() ? 'no' : !result() || solvable() ? 'yes' : 'try'}
      share={{ ready: solvable(), picture: () => <img src={levelPicture(rows(), 306, 176)} alt="" />, authorKey: 'games.crates.author' }}
      onGenerate={() => setGenerating(true)} solution={{ ready: solvable(), onOpen: () => void showSolution() }} player={player()}
      onClear={() => replace(emptyRoom())} clearable={rows().join() !== emptyRoom().join()}
      how={{ key: 'games.crates.editorTips', cards }} message={message()} onMessage={() => setMessage(null)} under onRoom={(r) => { room = r; if (!stroke) settle(); }}>
      <div class="crates-edit" ref={stage} data-draws={draws() ? '' : undefined} role="img" aria-label={t('ed.room', { w: rows()[0].length, h: rows().length })}>
        <canvas ref={canvas} /><canvas ref={over} />
        <Show when={size()}>{(s) => <span class="crates-edit-size" style={s().x > stage.clientWidth - 190 ? { right: `${stage.clientWidth - s().x + 40}px`, top: `${s().y}px` } : { left: `${s().x + 58}px`, top: `${s().y}px` }}>{s().text}</span>}</Show>
      </div>
      <Show when={generating()}>
        <GenerateDialog of={{ tiers, ...choices }} value={editorGen.options()} onValue={editorGen.set} make={(o) => generateRaw(settingsFor([o.range[0] + 1, o.range[1] + 1], o))}
          onDone={(made) => { replace(trimmed(made.rows)); setGenerating(false); }} onClose={() => setGenerating(false)} />
      </Show>
    </EditFrame>
  );
}

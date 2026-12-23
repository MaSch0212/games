// The Hive level editor, for the Workshop, in the editors' shared frame (shared/edit/): a workspace twice the largest
// level (tools.ts) under all the controls, drawn by the game's own renderer; tools for cells (honey, empty, cap, gap),
// their clues ({n}, -n-, ?, the honey count, patches) and line clues put on the spots the comb leaves for them. Generate
// fills the drawn comb with a level (state/fill.ts, web workers). Every change is checked in a worker (core/check.js):
// whether it can be solved without a guess, its difficulty, star lines and par.
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { username } from '../../shared/account';
import { useEditor, type EditStore } from '../../shared/edit/editor';
import { EditFrame } from '../../shared/edit/EditFrame';
import { EditRoute } from '../../shared/edit/EditRoute';
import { GenerateDialog, type GenerateOptions } from '../../shared/edit/GenerateDialog';
import { Hint } from '../../shared/edit/Hint';
import type { EditResult } from '../../shared/edit/Problems';
import { strokes, type Press } from '../../shared/edit/strokes';
import type { EditTool, ToolGroup } from '../../shared/edit/ToolSheet';
import { playLayout } from '../../shared/layout';
import { usePageClass } from '../../shared/page';
import type { Room } from '../../shared/play/room';
import { touchScreen } from '../../shared/prefs';
import { Choice } from '../../shared/ui/Choice';
import { TIERS } from '../core/classify.js';
import { TILINGS } from '../core/endless.js';
import { parse } from '../core/rules.js';
import { createRenderer } from '../game/renderer.js';
import { t } from '../i18n';
import { clock } from '../clock';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { fill, wishOf } from '../state/fill';
import { mine, type Layout } from '../state/mine';
import { CLUE_HEIGHT, cluePictures, clues } from '../ui/clues';
import { combPicture } from './picture';
import { tipCards, TIPS_SEEN } from './tips';
import { ToolPic } from './ToolPic';
import {
  addToPatch, blank, canPlace, capsOff, cellCount, cellsOf, clearSpot, filled, frameAround, isLineTool, joinBlock, lineSpots, paint, patchAt, removeFromPatch, sameLevel, splitBlock, tapSpot, tidy, TOOL_GROUPS,
  toWork, trim, workspace, type EdLevel, type Tiling, type ToolId,
} from './tools';
import './editor.css';

/** The fewest cells Generate fills. */
const MIN_FILL = 7;
const HISTORY = 100;
const AUTHOR_KEY = 'games.hive.author', LINE_HINT = 'games.hive.lineHint';
/** At hand on a phone at the start. */
const FIRST: ToolId[] = ['honey', 'empty', 'cap', 'line', 'patch', 'hidden'];

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  return <EditRoute back={back()} has={(id) => !!mine.find(id)}>{(id, made) => <Editor id={id} made={made} />}</EditRoute>;
}
const back = () => ({ href: '/hive#workshop', label: t('tabWorkshop') });

const layoutOf = (l: Layout | EdLevel): EdLevel => ({
  w: l.w, h: l.h, rows: [...l.rows], marks: [...l.marks], lines: l.lines.map((x) => [...x] as EdLevel['lines'][number]), ...(l.patches ? { patches: [...l.patches] } : {}),
  ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: [...l.blocks] } : {}),
});
/** The comb cut out of the workspace: what is saved, checked and played. */
const combOf = (work: EdLevel) => layoutOf(trim(work).lv);
/** An empty workspace of a tiling (none: hexagons). */
const startOf = (tiling?: Tiling) => { const ws = workspace(tiling); return blank(ws.w, ws.h, tiling); };

const store: EditStore<EdLevel> = {
  find: (id) => { const l = mine.find(id); return l && { name: l.name, level: toWork(layoutOf(l)), shared: !!l.publishedAt }; },
  create: (name, work) => { const lv = combOf(work), known = knownCheck(lv); return mine.create(name, lv, known && stored(known)).id; },
  update: (id, name, work) => {
    const lv = combOf(work), known = knownCheck(lv);
    mine.update(id, name, lv);
    if (known) mine.setCheck(id, lv, stored(known));
  },
  copy: (id, name) => { const l = mine.find(id)!; return mine.create(name, l, l.check, true).id; },
  publish: (id, author) => mine.publish(id, author),
};

/** The tools in their groups; the one that joins cells is there on blocks only. */
function toolGroups(blocks: () => boolean): () => ToolGroup[] {
  const made = TOOL_GROUPS.map((g) => ({ ...g, tools: g.tools.map((x): EditTool => ({ id: x.id, name: t(x.title), full: x.full && t(x.full), picture: () => <ToolPic id={x.id} /> })) }));
  const group = (id: string, columns: number, tools?: EditTool[]): ToolGroup => { const g = made.find((x) => x.id === id)!; return { id, name: t(g.title), tools: tools ?? g.tools, columns: { tablet: columns } }; };
  const cells = made[0].tools, plain = group('cells', 4, cells.filter((x) => x.id !== 'block')), joining = group('cells', 5), rest = [group('clues', 5), group('lines', 3)];
  return createMemo(() => [blocks() ? joining : plain, ...rest]);
}

function resultOf(r: CheckResult | null): EditResult {
  if (!r) return { state: 'busy' };
  if (r.status === 'ok') {
    const tierName = t('label.' + TIERS[r.tier - 1]), par = clock(r.par);
    return { state: 'ok', text: t('checkResult', { par, label: tierName }), short: par, tier: r.tier, tierName };
  }
  if (!('errors' in r)) return { state: 'bad', text: t('st.' + r.status), problems: [t('why.' + r.status)] };
  return { state: 'bad', text: r.errors.includes('empty') ? t('drawCells') : undefined, problems: r.errors.map((e) => t('err.' + e)) };
}

function Editor(props: { id?: string; made: (id: string) => void }) {
  const ed = useEditor<EdLevel>({ path: '/hive', id: props.id, made: props.made, store, blank: startOf, same: sameLevel, key: (work) => JSON.stringify(combOf(work)), most: HISTORY });
  const work = ed.level;
  const cut = createMemo(() => trim(work()));
  const empty = createMemo(() => !cellsOf(work()).length);
  const [tool, setTool] = createSignal<ToolId>('honey');
  const groups = toolGroups(() => work().tiling === 'blocks');
  // the block tool is for blocks only: another tiling (picked, undone) puts it down
  createEffect(() => { if (tool() === 'block' && work().tiling !== 'blocks') setTool('honey'); });

  // ---- the board ----
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, card: HTMLDivElement | undefined;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  // the gaps a line clue may go on; `taken`: one is there (drawn as its tab, not as a dot). Erase finds only those
  const slots = createMemo(() => {
    if (ed.shared() || !(isLineTool(tool()) || tool() === 'gap')) return [];
    const all = lineSpots(work()).map((s) => ({ ...s, taken: work().lines.some(([x, y, d]) => s.cells.some((c) => c.x === x && c.y === y && c.dir === d)) }));
    return tool() === 'gap' ? all.filter((s) => s.taken) : all;
  });
  // the gaps outlined to draw on (near the comb, where a cell may go)
  const outline = createMemo(() => (ed.shared() ? [] : frameAround(work())));
  const outlined = createMemo(() => new Set(outline().map(([x, y]) => `${x},${y}`)));

  let room: Room = { top: 0, right: 0, bottom: 0, left: 0 }, shownIn = '';
  /** moved, zoomed or drawn on: from then on the view stays where the player has it */
  let touched = false;
  function frame() {
    touched = false;
    const over = empty() ? card : hint;
    renderer?.frameView([...cellsOf(work()), ...outline()], over?.isConnected ? Math.max(0, over.getBoundingClientRect().bottom - room.top) : 0);
  }
  /** The hint covers no cells while the player has not moved the board, and goes with the first line clue. */
  let hint: HTMLElement | null = null;
  const [placed, setPlaced] = createSignal(false);
  const hinted = (el: HTMLElement | null) => { hint = el; if (el) requestAnimationFrame(() => { if (hint === el && !touched) frame(); }); };
  function laidOut(r: Room) {
    room = r;
    renderer?.setInsets(r);
    const now = playLayout();
    if (shownIn !== now || !touched) frame();
    shownIn = now;
  }
  // the renderer is made for one workspace: another tiling (picked, or by undo) gets a new one
  let mounted: Tiling | undefined;
  function mount() {
    renderer?.destroy();
    mounted = work().tiling;
    renderer = createRenderer(canvas, stage, parse(work()), { silent: true, editor: true });
    renderer.setInsets(room);
    renderer.setSlots(slots());
    renderer.setOutline(outline());
    frame();
  }
  onMount(() => {
    mount();
    createEffect(on(work, (l) => (l.tiling !== mounted ? mount() : renderer?.setBoard(parse(l))), { defer: true }));
    createEffect(on(slots, (s) => renderer?.setSlots(s), { defer: true }));
    createEffect(on(outline, (o) => renderer?.setOutline(o), { defer: true }));
    // Clear, and Undo of it: the comb may lie elsewhere than the empty board's outlines
    createEffect(on(empty, () => { if (!ed.history.drawing()) frame(); }, { defer: true }));
    onCleanup(strokes(canvas, {
      down, move, up, cancel: () => { stroke = null; blockDrag = null; ed.history.cancel(); }, tap,
      pan: (dx, dy) => { touched = true; renderer?.pan(dx, dy); }, zoom: (x, y, f) => { touched = true; renderer?.zoomAt(x, y, f); },
      hover: (at) => renderer?.setPointer(ed.shared() ? undefined : at?.x, at?.y),
    }));
  });
  onCleanup(() => renderer?.destroy());

  // ---- drawing: a press, drag and release is one step ----
  // With the patch tool a stroke groups the cells it passes into one patch (the one it starts in, or a new one), a tap on
  // a patch's cell takes it out, and so does the right button. With the block tool a drag from one unit to another joins
  // the rectangle between them, a tap splits a block.
  let stroke: { last: string; open: boolean; tool: ToolId; patch?: string | null; out?: [number, number] | null } | null = null;
  let blockDrag: { from: [number, number]; to: [number, number] } | null = null;
  const draw = (next: EdLevel) => { if (next !== work()) ed.history.draw(next); };
  const used = (p: Press): ToolId => (p.erase ? 'gap' : tool());

  function paintAt(x: number, y: number, first: boolean) {
    const k = `${x},${y}`;
    if (!stroke || k === stroke.last) return;
    stroke.last = k;
    if (stroke.tool !== 'patch') { draw(paint(work(), stroke.tool, x, y, first, stroke.open)); return; }
    const had = patchAt(work(), x, y);
    if (first && had) { stroke.patch = had; stroke.out = [x, y]; return; }
    stroke.out = null;
    const next = addToPatch(work(), x, y, stroke.patch ?? null);
    if (next !== work()) { stroke.patch ??= patchAt(next, x, y); draw(next); }
  }
  function down(p: Press): 'draw' | 'move' | 'tap' | null {
    const h = renderer?.pick(p.x, p.y);
    if (!h || ed.shared()) return 'move';
    if (h.kind === 'slot') return 'tap';
    renderer?.setPointer(undefined, undefined);
    if (p.erase && tool() === 'patch') { if (patchAt(work(), h.x, h.y)) { touched = true; ed.history.commit(removeFromPatch(work(), h.x, h.y)); } return null; }
    const tl = used(p), gap = work().rows[h.y][h.x] === '.';
    if (isLineTool(tl) || (tl === 'block' && gap)) return 'move';
    if (gap && !outlined().has(`${h.x},${h.y}`)) return 'tap';
    touched = true;
    if (tl === 'block') { blockDrag = { from: [h.x, h.y], to: [h.x, h.y] }; return 'draw'; }
    stroke = { last: '', open: capsOff(work(), h.x, h.y), tool: tl };
    paintAt(h.x, h.y, true);
    return 'draw';
  }
  function move(p: Press) {
    const h = renderer?.pick(p.x, p.y);
    if (h?.kind !== 'pos') return;
    if (blockDrag) blockDrag.to = [h.x, h.y]; else paintAt(h.x, h.y, false);
  }
  function up() {
    if (blockDrag) {
      const { from, to } = blockDrag;
      blockDrag = null;
      ed.history.commit(from[0] === to[0] && from[1] === to[1] ? splitBlock(work(), ...from) : joinBlock(work(), ...from, ...to) ?? work());
      return;
    }
    if (stroke?.tool === 'patch') draw(tidy(stroke.out ? removeFromPatch(work(), ...stroke.out) : work()));
    stroke = null;
    ed.history.end();
  }
  /** On a line clue's spot, or on empty space away from the comb: there a cell is put. */
  function tap(p: Press) {
    const h = renderer?.pick(p.x, p.y), tl = used(p);
    if (!h) return;
    touched = true;
    if (h.kind === 'slot' && tl !== 'gap') setPlaced(true);
    if (h.kind === 'slot') ed.history.commit(tl === 'gap' ? clearSpot(work(), slots()[h.i]) : tapSpot(work(), tl, slots()[h.i]));
    else if (tl !== 'gap' && canPlace(work(), h.x, h.y)) ed.history.commit(paint(work(), tl, h.x, h.y, true));
  }

  // ---- checking ----
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(combOf(work())) ?? null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(cut, () => {
    clearTimeout(timer);
    const lv = layoutOf(cut().lv), known = knownCheck(lv);
    setResult(known ?? null);
    if (known) return;
    timer = setTimeout(() => {
      void check(lv, { replace: true }).then((res) => {
        if (!res) return;
        if (sameLevel(cut().lv, lv)) setResult(res);
        const id = ed.id();
        if (id && !ed.shared()) mine.setCheck(id, lv, stored(res));
      });
    }, 400);
  }));
  onCleanup(() => clearTimeout(timer));
  const solvable = () => result()?.status === 'ok';

  // ---- Generate: a level made into the comb that is drawn ----
  const [generating, setGenerating] = createSignal(false), [message, setMessage] = createSignal<string | null>(null);
  const [options, setOptions] = createSignal<GenerateOptions>({ mode: 'mix', off: [], pick: [], range: [1, 1] });
  function make(o: GenerateOptions) {
    const { lv, at } = cut(), job = fill(layoutOf(lv), wishOf(o));
    return { promise: job.promise.then((g) => g && filled(g, at)), cancel: job.cancel };
  }

  const over = (): JSX.Element => (
    <Show when={!ed.shared()}>
      <Show when={empty()} fallback={<Show when={isLineTool(tool())}><Hint id={LINE_HINT} done={placed()} ref={hinted}>{t(touchScreen() ? 'lineHint' : 'lineHint.mouse')}</Hint></Show>}>
        <div class="hive-edit-shape" ref={card}>
          <span aria-hidden="true">{t('edTiling')}</span>
          <Choice<string> label={t('edTiling')} wide gold value={work().tiling ?? 'hex'} options={TILINGS.map((id) => ({ id, name: t(`tiling.${id}`) }))}
            onChange={(k) => ed.history.commit(startOf(k === 'hex' ? undefined : (k as Tiling)))} />
        </div>
      </Show>
    </Show>
  );
  return (
    <EditFrame game="hive" back={back()} editor={ed} result={resultOf(result())} groups={groups()} tool={tool()} onTool={(id) => setTool(id as ToolId)} eraser="gap" named toolsTitle={t('allTools')} first={FIRST}
      play={solvable() ? 'yes' : 'no'} share={{ ready: solvable(), picture: () => <img src={combPicture(cut().lv, 306)} alt="" />, authorKey: AUTHOR_KEY, author: username() ?? undefined }}
      onGenerate={() => { if (cellCount(cut().lv) < MIN_FILL) setMessage(t('genTooSmall', { n: MIN_FILL })); else setGenerating(true); }}
      onClear={() => ed.history.commit(startOf(work().tiling))} clearable={!empty()} how={{ key: TIPS_SEEN, cards: tipCards() }}
      message={message()} onMessage={() => setMessage(null)} over={over()} under onRoom={laidOut}>
      <div class="hive-edit" classList={{ locked: ed.shared() }} ref={stage}><canvas ref={canvas} role="img" aria-label={t('theComb')} /></div>
      <Show when={generating()}>
        <GenerateDialog of={{ tiers: TIERS.map((x: string) => t('label.' + x)), features: clues, pictures: cluePictures, height: CLUE_HEIGHT, text: t('fillText') }} value={options()} onValue={setOptions} make={make}
          onDone={(next) => { ed.history.commit(next); setGenerating(false); }} onClose={() => setGenerating(false)} />
      </Show>
    </EditFrame>
  );
}

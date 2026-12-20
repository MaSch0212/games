// The Hive level editor, for the Workshop: a frame of up to 33 × 17 positions drawn by the game's own renderer, a
// palette of cells (honey, empty, gap, cap on or off), their clues ({n}, -n-, ?, the honey count) and line clues put on
// the spots the comb leaves for them. Generate fills the drawn comb with a level of a chosen difficulty and clues (web
// workers). Every change is checked in a worker (core/check.js): whether it can be solved without a guess, its
// difficulty, star lines and par. Saved by hand, as in the other games' editors; a level that can be won can be played
// and shared.
import { useBeforeLeave, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { signedIn, signInEnabled, username } from '../../shared/account';
import { BackLink } from '../../shared/BackLink';
import { ClearButton } from '../../shared/ClearButton';
import { Icon } from '../../shared/Icon';
import { usePageClass } from '../../shared/page';
import { TIERS } from '../core/classify.js';
import { parse } from '../core/rules.js';
import { createRenderer } from '../game/renderer.js';
import { CustomDialog } from '../hub/CustomDialog';
import { TILINGS } from '../core/endless.js';
import { t } from '../i18n';
import { clock, Pips } from '../Stars';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import type { Custom } from '../state/endless';
import { fill } from '../state/fill';
import { mine, type PublishResult } from '../state/mine';
import { EditorTips, HexPic, tipsDue } from './EditorTips';
import { combPicture } from './picture';
import {
  addToPatch, blank, canPlace, joinBlock, splitBlock, capsOff, patchAt, removeFromPatch, tidy, cellCount, cellsOf, frameAround, isLineTool, lineSpots, paint, tapSpot, sameLevel, toWork, TOOL_GROUPS, trim, filled, workspace, type Tiling,
  type EdLevel, type ToolId,
} from './tools';

const AUTHOR_KEY = 'games.hive.author';
const HISTORY = 100;
/** The fewest cells Generate fills. */
const MIN_FILL = 7;

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  const params = useParams();
  // a new level gets its id when it is saved first: the editor stays as it is
  const [id, setId] = createSignal<string | null>(params.id ?? null);
  return <Editor id={id()} onCreated={setId} />;
}

/** A tool's picture in the palette: the cell it makes, with its clue. */
function ToolPic(props: { id: ToolId }): JSX.Element {
  const glyph: Partial<Record<ToolId, string>> = { patch: '3', empty: '2', together: '{2}', apart: '-2-', hidden: '?', radius: '3', line: '2', lineTogether: '{2}', lineApart: '-2-' };
  const kind = (): 'honey' | 'comb' | 'cap' | 'gap' => (props.id === 'honey' || props.id === 'radius' ? 'honey' : props.id === 'gap' ? 'gap' : props.id === 'cap' || props.id === 'patch' ? 'cap' : 'comb');
  // the block tool: four units, joined into one
  if (props.id === 'block') return (
    <span class="ed-hex-tool" aria-hidden="true">
      <svg class="edtip-hex cap" viewBox="0 0 40 36"><polygon points="3,2 37,2 37,34 3,34" /><path d="M20 2V34M3 18H37" class="ed-block-seam" /></svg>
    </span>
  );
  return (
    <span class="ed-hex-tool" classList={{ line: isLineTool(props.id), patch: props.id === 'patch' }} aria-hidden="true">
      <Show when={!isLineTool(props.id)}><HexPic kind={kind()} class={props.id === 'patch' ? 'patch' : ''} /></Show>
      <Show when={glyph[props.id]}><span class="ed-glyph" classList={{ small: glyph[props.id]!.length > 2 }}>{glyph[props.id]}</span></Show>
    </span>
  );
}

function Editor(props: { id: string | null; onCreated: (id: string) => void }) {
  const navigate = useNavigate();
  let id = props.id;
  const found = id ? mine.find(id) : null;
  if (id && !found) queueMicrotask(() => navigate('/hive#workshop', { replace: true }));
  const readOnly = () => !!(id && mine.find(id)?.publishedAt);
  const layoutOf = (l: EdLevel): EdLevel => ({ w: l.w, h: l.h, rows: [...l.rows], marks: [...l.marks], lines: l.lines.map((x) => [...x] as EdLevel['lines'][number]), ...(l.patches ? { patches: [...l.patches] } : {}),
    ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: [...l.blocks] } : {}) });
  // a fresh workspace of a tiling (none: hexagons), empty
  const startOf = (tiling?: Tiling) => { const ws = workspace(tiling); return blank(ws.w, ws.h, tiling); };

  const [name, setName] = createSignal(found?.name ?? '');
  // what is drawn on: a workspace twice the largest level (tools.ts); `level`, the comb trimmed out of it, is what is
  // checked, saved and played
  const [work, setWork] = createSignal<EdLevel>(found ? toWork(layoutOf(found)) : startOf());
  const cut = createMemo(() => trim(work()));
  const level = () => cut().lv;
  const snapshot = () => JSON.stringify({ n: name().trim() || t('untitled'), l: layoutOf(level()) });
  const [saved, setSaved] = createSignal(found ? JSON.stringify({ n: found.name, l: layoutOf(found) }) : null);
  const dirty = () => saved() !== snapshot();
  const [tool, setTool] = createSignal<ToolId>('honey');
  // the block tool is for blocks only: another tiling (picked, cleared, undone) puts it down
  createEffect(() => { if (tool() === 'block' && work().tiling !== 'blocks') setTool('honey'); });
  const [past, setPast] = createSignal<EdLevel[]>([]);
  const [future, setFuture] = createSignal<EdLevel[]>([]);
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(level()) ?? null);
  const [publishing, setPublishing] = createSignal(false);
  const [tips, setTips] = createSignal(!readOnly() && tipsDue());
  const [choosing, setChoosing] = createSignal(false);
  const [generating, setGenerating] = createSignal<{ cancel: () => void } | null>(null);
  let lastChoice: Custom = { difficulty: 'medium', feats: [] };

  // ---- the board ----
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  // the gaps a line clue may go on; `taken`: one is there (drawn as its tab, not as a dot)
  const slots = createMemo(() => (isLineTool(tool()) && !readOnly() ? lineSpots(work()).map((s) => ({ ...s, taken: work().lines.some(([x, y, d]) => s.cells.some((c) => c.x === x && c.y === y && c.dir === d)) })) : []));
  // the gaps outlined to draw on (near the comb, where a cell may go)
  const outline = createMemo(() => (readOnly() ? [] : frameAround(work())));
  const shown = createMemo(() => new Set(outline().map(([x, y]) => `${x},${y}`)));
  // the renderer is made for one workspace: another tiling (picked, or by undo) gets a new one
  let mounted: Tiling | undefined;
  function mount() {
    renderer?.destroy();
    mounted = work().tiling;
    renderer = createRenderer(canvas, stage, parse(work()), { silent: true, editor: true });
    renderer.setSlots(slots());
    renderer.setOutline(outline());
    renderer.frameView([...cellsOf(work()), ...outline()]);
  }
  onMount(() => {
    mount();
    createEffect(on(work, (l) => (l.tiling !== mounted ? mount() : renderer?.setBoard(parse(l))), { defer: true }));
    createEffect(on(slots, (s) => renderer?.setSlots(s), { defer: true }));
    createEffect(on(outline, (o) => renderer?.setOutline(o), { defer: true }));
    canvas.addEventListener('wheel', onWheel, { passive: false });
  });
  onCleanup(() => { renderer?.destroy(); canvas?.removeEventListener('wheel', onWheel); });

  // ---- editing ----
  function commit(next: EdLevel) {
    if (sameLevel(next, work())) return;
    setPast((p) => [...p.slice(-HISTORY + 1), work()]);
    setFuture([]);
    setWork(next);
  }
  const undo = () => {
    const p = past();
    if (!p.length || readOnly()) return;
    setFuture((f) => [work(), ...f]);
    setPast(p.slice(0, -1));
    setWork(p[p.length - 1]);
  };
  const redo = () => {
    const f = future();
    if (!f.length || readOnly()) return;
    setPast((p) => [...p, work()]);
    setFuture(f.slice(1));
    setWork(f[0]);
  };

  // One stroke (press, drag, release) is one step of the history. Two fingers move and zoom the board; a drag that
  // starts on empty space (no cell, no outline), or with the middle button, moves it, and a tap there puts a cell; the
  // wheel zooms. The right button draws gaps. With the patch tool a stroke groups the cells it passes into one patch
  // (the one it starts in, or a new one), a tap on a patch cell takes it out, and so does the right button.
  const pts = new Map<number, [number, number]>();
  let stroke: { start: EdLevel; last: string; open: boolean; tool: ToolId; patch?: string | null; out?: [number, number] | null } | null = null;
  let pan: [number, number] | null = null;
  // a press on empty space: a move if it drags, else a tap that puts a cell there
  let maybe: { at: [number, number]; x: number; y: number; tool: ToolId } | null = null;
  let pinch: { d: number; x: number; y: number } | null = null;
  // the block tool: a drag from one unit to another joins the rectangle between them, a tap splits a block
  let blockDrag: { from: [number, number]; to: [number, number] } | null = null;
  const local = (e: PointerEvent | WheelEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const two = () => {
    const [a, b] = [...pts.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
  };
  function paintAt(x: number, y: number, tap: boolean) {
    if (!stroke) return;
    const k = `${x},${y}`;
    if (k === stroke.last) return;
    stroke.last = k;
    if (stroke.tool === 'patch') {
      const had = patchAt(work(), x, y);
      if (tap && had) { stroke.patch = had; stroke.out = [x, y]; return; }
      stroke.out = null;
      const next = addToPatch(work(), x, y, stroke.patch ?? null);
      if (next !== work()) { stroke.patch ??= patchAt(next, x, y); setWork(next); }
      return;
    }
    const next = paint(work(), stroke.tool, x, y, tap, stroke.open);
    if (next !== work()) setWork(next);
  }
  function onDown(e: PointerEvent) {
    if (!renderer || e.button > 2) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const p = local(e);
    pts.set(e.pointerId, p);
    if (pts.size > 1) {
      // a second finger: the stroke so far was the start of a move, not drawing
      if (stroke) { setWork(stroke.start); stroke = null; }
      pan = null; maybe = null;
      pinch = two();
      return;
    }
    const h = renderer.pick(p[0], p[1]);
    if (e.button === 1 || !h || readOnly()) { pan = p; return; }
    if (h.kind === 'slot') { commit(tapSpot(work(), tool(), slots()[h.i])); return; }
    if (e.button === 2 && tool() === 'patch') { if (patchAt(work(), h.x, h.y)) commit(removeFromPatch(work(), h.x, h.y)); return; }
    const t = e.button === 2 ? 'gap' : tool();
    if (isLineTool(t)) { pan = p; return; }
    if (t === 'block') { if (work().rows[h.y][h.x] === '.') { pan = p; return; } blockDrag = { from: [h.x, h.y], to: [h.x, h.y] }; return; }
    if (work().rows[h.y][h.x] === '.' && !shown().has(`${h.x},${h.y}`)) { maybe = { at: p, x: h.x, y: h.y, tool: t }; return; }
    stroke = { start: work(), last: '', open: capsOff(work(), h.x, h.y), tool: t };
    paintAt(h.x, h.y, true);
  }
  function onMove(e: PointerEvent) {
    if (!pts.has(e.pointerId) || !renderer) return;
    const p = local(e);
    pts.set(e.pointerId, p);
    if (pinch && pts.size === 2) {
      const now = two();
      renderer.pan(now.x - pinch.x, now.y - pinch.y);
      if (pinch.d > 0 && now.d > 0) renderer.zoomAt(now.x, now.y, now.d / pinch.d);
      pinch = now;
      return;
    }
    if (maybe && Math.hypot(p[0] - maybe.at[0], p[1] - maybe.at[1]) > 8) { renderer.pan(p[0] - maybe.at[0], p[1] - maybe.at[1]); pan = p; maybe = null; return; }
    if (pan) { renderer.pan(p[0] - pan[0], p[1] - pan[1]); pan = p; return; }
    if (blockDrag) { const h = renderer.pick(p[0], p[1]); if (h?.kind === 'pos') blockDrag.to = [h.x, h.y]; return; }
    if (stroke) { const h = renderer.pick(p[0], p[1]); if (h?.kind === 'pos') paintAt(h.x, h.y, false); }
  }
  function onUp(e: PointerEvent) {
    pts.delete(e.pointerId);
    if (pinch) { pinch = null; if (pts.size === 1) pan = [...pts.values()][0]; return; }
    if (pan) { pan = pts.size ? [...pts.values()][0] : null; return; }
    if (blockDrag) {
      const { from, to } = blockDrag;
      blockDrag = null;
      if (from[0] === to[0] && from[1] === to[1]) commit(splitBlock(work(), ...from));
      else commit(joinBlock(work(), from[0], from[1], to[0], to[1]) ?? work());
      return;
    }
    if (maybe) { const m = maybe; maybe = null; if (m.tool !== 'gap' && canPlace(work(), m.x, m.y)) commit(paint(work(), m.tool, m.x, m.y, true)); return; }
    if (!stroke) return;
    const start = stroke.start;
    if (stroke.tool === 'patch') setWork(tidy(stroke.out ? removeFromPatch(work(), ...stroke.out) : work()));
    stroke = null;
    if (!sameLevel(start, work())) { setPast((p) => [...p.slice(-HISTORY + 1), start]); setFuture([]); }
  }
  function onWheel(e: WheelEvent) {
    if (!renderer) return;
    e.preventDefault();
    const [x, y] = local(e);
    renderer.zoomAt(x, y, e.deltaY < 0 ? 1.15 : 1 / 1.15);
  }
  const onKey = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (!readOnly() && dirty()) save(); }
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));

  // ---- Generate ----
  function startFill(choice: Custom) {
    setChoosing(false);
    lastChoice = choice;
    const before = work(), at = cut().at;
    const job = fill(layoutOf(level()), choice);
    setGenerating(job);
    void job.promise.then((g) => {
      if (generating() !== job) return; // cancelled
      setGenerating(null);
      if (!g) { alert(t('genFailed')); return; }
      if (sameLevel(work(), before)) commit(filled(g, at));
    });
  }
  const cancelFill = () => { const j = generating(); setGenerating(null); j?.cancel(); };
  onCleanup(() => generating()?.cancel());
  function askFill() {
    if (cellCount(level()) < MIN_FILL) { alert(t('genTooSmall', { n: MIN_FILL })); return; }
    setChoosing(true);
  }

  // ---- checking ----
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(cut, () => {
    clearTimeout(checkTimer);
    const lv = layoutOf(level());
    const known = knownCheck(lv);
    setResult(known ?? null);
    if (known) return;
    checkTimer = setTimeout(() => {
      void check(lv, { replace: true }).then((res) => {
        if (res && sameLevel(level(), lv)) setResult(res);
        if (res && id && !readOnly()) mine.setCheck(id, lv, stored(res));
      });
    }, 400);
  }));
  onCleanup(() => clearTimeout(checkTimer));
  const solvable = () => result()?.status === 'ok';

  // ---- saving ----
  function save(): string {
    const nm = name().trim() || t('untitled');
    const lv = layoutOf(level());
    const known = knownCheck(lv);
    setName(nm);
    setSaved(snapshot()); // first: the new address below must not ask about unsaved changes
    if (!id) {
      const created = mine.create(nm, lv, known ? stored(known) : undefined);
      id = created.id;
      props.onCreated(id);
      navigate(`/hive/editor/${id}`, { replace: true });
    } else {
      mine.update(id, nm, lv);
      if (known) mine.setCheck(id, lv, stored(known));
    }
    return id;
  }
  const play = () => { const lid = readOnly() ? id! : save(); navigate(`/hive/mine/${lid}`); };
  function editCopy() {
    const l = mine.find(id!);
    if (!l) return;
    const copy = mine.create(t('copyOf', { name: name() }), l, l.check, true);
    navigate(`/hive/editor/${copy.id}`);
  }
  useBeforeLeave((e) => {
    if (readOnly() || !dirty() || e.defaultPrevented) return;
    if (!saved() && !cellsOf(work()).length && !name().trim()) return; // nobody touched it
    e.preventDefault();
    setTimeout(() => { if (window.confirm(t('leaveConfirm'))) e.retry(true); }, 0);
  });

  const status = createMemo(() => {
    const r = result();
    if (!r) return { cls: 'busy', text: t('st.checking') };
    if (r.status === 'ok') return { cls: 'ok', text: t('checkResult', { par: clock(r.par), label: t('label.' + TIERS[r.tier - 1]), n: r.stars[1] }) };
    return { cls: 'bad', text: t('st.' + r.status) };
  });

  return (
    <>
      <header>
        <BackLink href="/hive#workshop" label={t('tabWorkshop')} />
        <div class="level-head ed-head">
          <h1 class="level-title">
            <label class="ed-name">
              <input type="text" maxLength={60} placeholder={t('untitled')} value={name()} disabled={readOnly()}
                onInput={(e) => setName(e.currentTarget.value)} aria-label={t('levelName')} />
              <Show when={!readOnly()}><Icon name="pencil" /></Show>
            </label>
          </h1>
          <div class={`level-facts ed-check ${status().cls}`} role="status">
            <Show when={readOnly()}><Icon name="lock" /></Show>
            <Show when={result()?.status === 'ok'}>
              {(() => { const r = result() as Extract<CheckResult, { status: 'ok' }>; return <span class="level-tier" data-tier={r.tier}><span class="pips"><Pips tier={r.tier} /></span></span>; })()}
            </Show>
            <span class="ed-check-text" title={status().text}>
              <Show when={result()?.status === 'ok'}><Icon name="circle-check" /> </Show>{status().text}
            </span>
          </div>
        </div>
        <Show when={!readOnly()} fallback={<span class="head-spacer" aria-hidden="true" />}>
          <div class="grp ed-save">
            {/* the controls, with a finger or a mouse (on a touch screen the hint below the board is hidden) */}
            <button type="button" data-sfx="open" onClick={() => setTips(true)} aria-label={t('edTip.show')} title={t('edTip.show')}>
              <Icon name="help" /><span class="lbl" aria-hidden="true">{t('edTip.short')}</span>
            </button>
            <button type="button" disabled={!dirty()} onClick={save} aria-label={dirty() ? t('save') : t('saved')}>
              <Icon name="save" /><span class="lbl" aria-hidden="true">{t('save')}</span>
            </button>
          </div>
        </Show>
      </header>


      <ul class="ed-problems">
        <Show when={readOnly()}><li class="ed-note">{t('publishedNote')}</li></Show>
        <Show when={result()?.status === 'invalid'}>
          <For each={(result() as { errors: string[] }).errors}>{(e) => <li>{t('err.' + e)}</li>}</For>
        </Show>
      </ul>

      <div class="ed-main hive-editor">
        <div class="ed-stage" ref={stage}>
          <canvas ref={canvas} class="ed-hive" classList={{ locked: readOnly() }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()} />
        </div>

        <Show when={!readOnly()}>
          <div class="ed-palette">
            {/* an empty board: which cells the level has */}
            <Show when={!cellsOf(work()).length}>
              <div class="ed-group">
                <div class="ed-group-name">{t('edTiling')}</div>
                <div class="seg ed-tiling" role="radiogroup" aria-label={t('edTiling')}>
                  <For each={TILINGS}>
                    {(k) => (
                      <button type="button" role="radio" data-sfx="toggle" aria-checked={(work().tiling ?? 'hex') === k ? 'true' : 'false'}
                        onClick={() => { if ((work().tiling ?? 'hex') !== k) setWork(startOf(k === 'hex' ? undefined : (k as Tiling))); }}>{t(`tiling.${k}`)}</button>
                    )}
                  </For>
                </div>
              </div>
            </Show>
            <For each={TOOL_GROUPS}>
              {(g) => (
                <div class="ed-group">
                  <div class="ed-group-name">{t(g.title)}</div>
                  <div class="ed-tiles" role="radiogroup" aria-label={t(g.title)}>
                    <For each={g.tools.filter((x) => x.id !== 'block' || work().tiling === 'blocks')}>
                      {(x) => (
                        <button type="button" role="radio" class="ed-tile" aria-checked={tool() === x.id ? 'true' : 'false'}
                          title={t(x.title)} aria-label={t(x.title)} onClick={() => setTool(x.id)}>
                          <ToolPic id={x.id} />
                        </button>
                      )}
                    </For>
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>

        <div class="playbar">
          <div class="groups">
            <Show when={!readOnly()} fallback={<span />}>
              <div class="grp">
                <button type="button" disabled={!past().length} onClick={undo} title="Ctrl+Z" aria-label={t('undo')}>
                  <Icon name="undo-2" /><span class="lbl" aria-hidden="true">{t('undo')}</span>
                </button>
                <button type="button" data-sfx="open" title={t('fillTitle')} onClick={askFill}>
                  <Icon name="wand-sparkles" /><span class="lbl">{t('generate')}</span>
                </button>
                <ClearButton label={t('clearBoard')} confirm={t('restartConfirm')} empty={cellCount(level()) === 0} onClear={() => commit(startOf(work().tiling))} />
              </div>
            </Show>
            <div class="grp">
              <Show when={readOnly()}>
                <button type="button" onClick={editCopy}><Icon name="copy" /><span class="lbl">{t('editCopy')}</span></button>
              </Show>
              <Show when={!readOnly() && signInEnabled()}>
                {/* octagons and blocks: the server does not take them yet */}
                <button type="button" data-sfx="open" disabled={!solvable() || !!level().tiling}
                  title={level().tiling ? t('publishTilingSoon') : !solvable() ? t('checkNote') : signedIn() ? t('publishTitle') : t('publishSignIn')}
                  onClick={() => setPublishing(true)}>
                  <Icon name="share-2" /><span class="lbl">{t('publish')}</span>
                </button>
              </Show>
              <button type="button" disabled={!solvable()} title={solvable() ? undefined : t('checkNote')} onClick={play}>
                <Icon name="play" /><span class="lbl">{t('play')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <Show when={!readOnly()}><p class="hint">{isLineTool(tool()) ? t('editorHintLines') : t('editorHint')}</p></Show>
      <Show when={tips()}><EditorTips onClose={() => setTips(false)} /></Show>

      <Show when={choosing()}>
        <CustomDialog settings={lastChoice} onCancel={() => setChoosing(false)} onGenerate={startFill} />
      </Show>
      <Show when={generating()}>
        <div class="overlay">
          <div class="dialog" role="dialog" aria-live="polite">
            <div class="spinner" aria-hidden="true" />
            <h2>{t('generating')}</h2>
            <p class="muted">{t('fillNote')}</p>
            <div class="row"><button type="button" data-sfx="close" onClick={cancelFill}>{t('cancel')}</button></div>
          </div>
        </div>
      </Show>

      <Show when={publishing()}>
        <PublishDialog name={name().trim() || t('untitled')} level={level()} onClose={() => setPublishing(false)}
          onPublish={async (author) => { const lid = save(); return mine.publish(lid, author); }} />
      </Show>
    </>
  );
}

function PublishDialog(props: { name: string; level: EdLevel; onClose: () => void; onPublish: (author: string) => Promise<PublishResult> }) {
  const known = (() => { try { return localStorage.getItem(AUTHOR_KEY); } catch { return null; } })();
  const [author, setAuthor] = createSignal(known ?? username() ?? '');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const picture = () => combPicture(props.level, 240);
  async function go() {
    setBusy(true);
    setError(null);
    const a = author().trim();
    try { localStorage.setItem(AUTHOR_KEY, a); } catch { /* storage unavailable */ }
    const r = await props.onPublish(a);
    setBusy(false);
    if (r === 'ok') props.onClose();
    else setError(t('pub.' + r));
  }
  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget && !busy()) props.onClose(); }}>
      <div class="dialog publish-dialog" role="dialog" aria-modal="true" aria-labelledby="publish-head">
        <h2 id="publish-head">{t('publishHead')}</h2>
        <Show when={picture()}><img class="publish-pic" src={picture()} alt="" /></Show>
        <p><b>{props.name}</b></p>
        <Show when={signedIn()} fallback={<p>{t('publishSignIn')}</p>}>
          <p class="muted">{t('publishText')}</p>
          <label class="field">
            <span>{t('publishAuthor')}</span>
            <input type="text" maxLength={60} value={author()} onInput={(e) => setAuthor(e.currentTarget.value)} />
          </label>
        </Show>
        <Show when={error()}><p class="ed-error" role="alert">{error()}</p></Show>
        <div class="row">
          <button type="button" data-sfx="close" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</button>
          <Show when={signedIn()}>
            <button type="button" class="primary" disabled={busy()} onClick={() => void go()}><Icon name="share-2" /> {t('publishGo')}</button>
          </Show>
        </div>
      </div>
    </div>
  );
}

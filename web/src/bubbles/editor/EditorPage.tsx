// The Bubbles level editor, for the Workshop: a board of 11 columns drawn by the game's own renderer, a palette of
// every bubble the campaign has, the colour to place them in, a new draw of the bubbles to shoot and the power meter.
// Every change is checked in a worker (core/check.js): whether the level can be played, its par, shot limit, star
// lines and difficulty. Saved by hand, as in Sokoban's editor; a level that can be cleared can be played and shared.
import { useBeforeLeave, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { signedIn, signInEnabled, username } from '../../shared/account';
import { BackLink } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { usePageClass } from '../../shared/page';
import { theme } from '../../shared/theme';
import { EDITOR_COLS, MAX_ROWS, editorDef } from '../core/check.js';
import { cellChar, charCell, COLORS, initialState, loadLevel } from '../core/engine.js';
import { levelPicture } from '../game/level-picture';
import { createRenderer } from '../game/renderer.js';
import { t, tr } from '../i18n';
import { Pips } from '../Stars';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { mine, type PublishResult } from '../state/mine';
import { EditorTips, tipsDue, touchScreen } from './EditorTips';
import { cycled, TOOLS, toolOf, toolPictures, toolValue, type ToolId } from './tools';

const AUTHOR_KEY = 'games.bubbles.author';
const HISTORY = 100;
/** A new level: an empty field (one row of empty cells, the least the rows of a level keep) */
const START = ['.'.repeat(EDITOR_COLS)];

const randomSeed = () => (Math.random() * 0x100000000) >>> 0;
/** Rows from the cells of the edit grid, without the empty rows at the bottom. */
function rowsOf(cells: number[], H: number): string[] {
  const rows: string[] = [];
  for (let r = 0; r < H; r++) {
    const w = r & 1 ? EDITOR_COLS - 1 : EDITOR_COLS;
    let s = '';
    for (let c = 0; c < w; c++) s += cellChar(cells[r * EDITOR_COLS + c] ?? 0);
    rows.push(s);
  }
  while (rows.length > 1 && /^\.*$/.test(rows[rows.length - 1])) rows.pop();
  return rows;
}
function cellsOf(rows: string[], H: number): number[] {
  const cells = new Array(H * EDITOR_COLS).fill(0);
  rows.forEach((row, r) => { [...row].forEach((ch, c) => { if (r < H) cells[r * EDITOR_COLS + c] = charCell(ch); }); });
  return cells;
}
/** The rows the edit grid shows: the level and room below it to build on. */
const gridRows = (rows: string[]) => Math.min(MAX_ROWS, Math.max(12, rows.length + 4));
/** About how many rows the board shows at once; a taller level scrolls. */
const SHOWN = 20;

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  const params = useParams();
  // a new level gets its id when it is saved first: the editor stays as it is
  const [id, setId] = createSignal<string | null>(params.id ?? null);
  return <Editor id={id()} onCreated={setId} />;
}

function Editor(props: { id: string | null; onCreated: (id: string) => void }) {
  const navigate = useNavigate();
  let id = props.id;
  const level = id ? mine.find(id) : null;
  if (id && !level) queueMicrotask(() => navigate('/bubbles#workshop', { replace: true }));
  const readOnly = () => !!(id && mine.find(id)?.publishedAt);

  const [name, setName] = createSignal(level?.name ?? '');
  const [rows, setRows] = createSignal<string[]>(level?.rows ?? START);
  const [seed, setSeed] = createSignal(level?.seed ?? randomSeed());
  const [powers, setPowers] = createSignal(!!level?.powers);
  const snapshot = () => JSON.stringify({ n: name().trim() || t('untitled'), r: rows(), s: seed(), p: powers() });
  const [saved, setSaved] = createSignal(level ? JSON.stringify({ n: level.name, r: level.rows, s: level.seed, p: !!level.powers }) : null);
  const dirty = () => saved() !== snapshot();
  const [tool, setTool] = createSignal<ToolId>('bubble');
  const [colour, setColour] = createSignal(1);
  const [past, setPast] = createSignal<string[][]>([]);
  const [future, setFuture] = createSignal<string[][]>([]);
  const input = () => ({ rows: rows(), seed: seed(), powers: powers() });
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(input()) ?? null);
  const [publishing, setPublishing] = createSignal(false);
  const [tips, setTips] = createSignal(!readOnly() && tipsDue());
  const pictures = createMemo(() => toolPictures(colour(), theme()));

  // ---- the board ----
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  const H = createMemo(() => gridRows(rows()));
  const boardL = createMemo(() => loadLevel({ cols: EDITOR_COLS, rows: Array.from({ length: H() }, (_, r) => '.'.repeat(r & 1 ? EDITOR_COLS - 1 : EDITOR_COLS)), shots: 0, view: H() + 1, height: H() + 2 }));
  const stateOf = () => {
    const def = editorDef(input());
    const L = loadLevel({ ...def, rows: rowsOf(cellsOf(rows(), H()), H()), shots: 0, view: H() + 1, height: H() + 2 });
    return { ...initialState(L), top: 0 };
  };
  onMount(() => {
    createEffect(on(boardL, (L) => {
      renderer?.destroy();
      renderer = createRenderer(canvas, stage, L, { silent: true, follow: false, rows: SHOWN });
      renderer.load(stateOf());
    }));
    createEffect(on([rows, seed, powers], () => renderer?.show(stateOf()), { defer: true }));
  });
  onCleanup(() => renderer?.destroy());

  // ---- editing ----
  function commit(next: string[]) {
    if (next.join('\n') === rows().join('\n')) return;
    setPast((p) => [...p.slice(-HISTORY + 1), rows()]);
    setFuture([]);
    setRows(next);
  }
  const undo = () => {
    const p = past();
    if (!p.length || readOnly()) return;
    setFuture((f) => [rows(), ...f]);
    setPast(p.slice(0, -1));
    setRows(p[p.length - 1]);
  };
  const redo = () => {
    const f = future();
    if (!f.length || readOnly()) return;
    setPast((p) => [...p, rows()]);
    setFuture(f.slice(1));
    setRows(f[0]);
  };
  // one stroke (press, drag, release) is one step of the history
  let stroke: { start: string[]; last: number; cells: number[] } | null = null;
  function paintAt(cell: number, tap: boolean) {
    if (!stroke || cell < 0 || cell === stroke.last) return;
    stroke.last = cell;
    const v = stroke.cells[cell] ?? 0;
    const want = toolValue(tool(), colour());
    // a tap on a special of the chosen kind changes it (its line, its shots, its other colour)
    const step = tap && v && toolOf(v) === tool() ? cycled(v) : null;
    const nv = step ?? want;
    if (nv === v) return;
    stroke.cells[cell] = nv;
    setRows(rowsOf(stroke.cells, H()));
  }
  // Scrolling a tall board: two fingers anywhere, or one finger (or the mouse) from outside the cells, the walls
  // and the floor; the mouse wheel scrolls the stage as any page.
  const down = new Map<number, number>(); // pointer id → its clientY
  let pan: { y: number; top: number } | null = null;
  const fingersY = () => [...down.values()].reduce((a, b) => a + b, 0) / down.size;
  function startPan() { pan = { y: fingersY(), top: stage.scrollTop }; }
  function onDown(e: PointerEvent) {
    if (!renderer || e.button > 0) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    down.set(e.pointerId, e.clientY);
    if (down.size > 1) {
      // a second finger: the stroke so far was the start of a scroll, not painting
      if (stroke) { setRows(stroke.start); stroke = null; }
      startPan();
      return;
    }
    const cell = renderer.cellAt(e.clientX, e.clientY);
    if (cell < 0 || readOnly()) { startPan(); return; }
    stroke = { start: rows(), last: -1, cells: cellsOf(rows(), H()) };
    paintAt(cell, true);
  }
  function onMove(e: PointerEvent) {
    if (!down.has(e.pointerId)) return;
    down.set(e.pointerId, e.clientY);
    if (pan) { stage.scrollTop = pan.top - (fingersY() - pan.y); return; }
    if (stroke && renderer) paintAt(renderer.cellAt(e.clientX, e.clientY), false);
  }
  function onUp(e: PointerEvent) {
    down.delete(e.pointerId);
    if (pan) { if (down.size) startPan(); else pan = null; return; }
    if (!stroke) return;
    const start = stroke.start;
    stroke = null;
    if (start.join('\n') !== rows().join('\n')) { setPast((p) => [...p.slice(-HISTORY + 1), start]); setFuture([]); }
  }
  const onKey = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));

  // ---- checking ----
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on([rows, seed, powers], () => {
    clearTimeout(checkTimer);
    const lv = input();
    const known = knownCheck(lv);
    setResult(known ?? null);
    if (known) return;
    checkTimer = setTimeout(() => {
      void check(lv, { replace: true }).then((res) => {
        if (res && JSON.stringify(input()) === JSON.stringify(lv)) setResult(res);
        if (res && id && !readOnly()) mine.setCheck(id, lv, stored(res));
      });
    }, 500);
  }));
  onCleanup(() => clearTimeout(checkTimer));
  const solvable = () => result()?.status === 'ok';

  // ---- saving ----
  function save(): string {
    const nm = name().trim() || t('untitled');
    const lv = input();
    const known = knownCheck(lv);
    setName(nm);
    setSaved(snapshot()); // first: the new address below must not ask about unsaved changes
    if (!id) {
      const created = mine.create(nm, lv.rows, lv.seed, lv.powers, known ? stored(known) : undefined);
      id = created.id;
      props.onCreated(id);
      navigate(`/bubbles/editor/${id}`, { replace: true });
    } else {
      mine.update(id, nm, lv.rows, lv.seed, lv.powers);
      if (known) mine.setCheck(id, lv, stored(known));
    }
    return id;
  }
  const play = () => { const lid = readOnly() ? id! : save(); navigate(`/bubbles/mine/${lid}`); };
  function editCopy() {
    const l = mine.find(id!);
    if (!l) return;
    const copy = mine.create(t('copyOf', { name: name() }), l.rows, l.seed, !!l.powers, l.check, true);
    navigate(`/bubbles/editor/${copy.id}`);
  }
  useBeforeLeave((e) => {
    if (readOnly() || !dirty() || e.defaultPrevented) return;
    if (!saved() && rows().join('\n') === START.join('\n') && !name().trim()) return; // nobody touched it
    e.preventDefault();
    setTimeout(() => { if (window.confirm(t('leaveConfirm'))) e.retry(true); }, 0);
  });

  const status = createMemo(() => {
    const r = result();
    if (!r) return { cls: 'busy', text: t('st.checking') };
    if (r.status === 'ok') return { cls: 'ok', text: t('checkResult', { par: r.par, shots: r.shots, label: tr('label.', r.label) }) };
    return { cls: 'bad', text: t('st.' + r.status) };
  });

  return (
    <>
      <header>
        <BackLink href="/bubbles#workshop" label={t('tabWorkshop')} />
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
            {/* touch screens: the controls (the hint below the board is hidden there) */}
            <Show when={touchScreen()}>
              <button type="button" data-sfx="open" onClick={() => setTips(true)} aria-label={t('edTip.show')} title={t('edTip.show')}>
                <Icon name="help" /><span class="lbl" aria-hidden="true">{t('edTip.short')}</span>
              </button>
            </Show>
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

      <div class="ed-main bubbles-editor">
        <div class="ed-stage" ref={stage}>
          <canvas ref={canvas} class="ed-bubbles" classList={{ locked: readOnly() }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()} />
        </div>

        <Show when={!readOnly()}>
          <div class="ed-palette">
            <div class="ed-group">
              <div class="ed-group-name">{t('colour')}</div>
              <div class="ed-colours" role="radiogroup" aria-label={t('colour')}>
                <For each={Array.from({ length: COLORS }, (_, k) => k + 1)}>
                  {(c) => (
                    <button type="button" role="radio" class="ed-tile ed-colour" aria-checked={colour() === c ? 'true' : 'false'}
                      aria-label={`${t('colour')} ${c}`} onClick={() => setColour(c)}>
                      <img src={toolPictures(c, theme()).bubble} alt="" draggable={false} />
                    </button>
                  )}
                </For>
              </div>
            </div>
            <div class="ed-group">
              <div class="ed-group-name">{t('tools')}</div>
              <div class="ed-tiles" role="radiogroup" aria-label={t('tools')}>
                <For each={TOOLS}>
                  {(x) => (
                    <button type="button" role="radio" class="ed-tile" aria-checked={tool() === x.id ? 'true' : 'false'}
                      title={t(x.title)} aria-label={t(x.title)} onClick={() => setTool(x.id)}>
                      <Show when={pictures()[x.id]} fallback={<Icon name={x.id === 'erase' ? 'eraser' : 'sparkles'} />}>
                        <img src={pictures()[x.id]} alt="" draggable={false} />
                      </Show>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Show>

        <div class="playbar">
          <div class="groups">
            <Show when={!readOnly()} fallback={<span />}>
              <div class="grp">
                <button type="button" disabled={!past().length} onClick={undo} title="Ctrl+Z" aria-label={t('undo')}>
                  <Icon name="undo-2" /><span class="lbl" aria-hidden="true">{t('undoShort')}</span>
                </button>
                <button type="button" title={t('newDrawTitle')} onClick={() => setSeed(randomSeed())}>
                  <Icon name="shuffle" /><span class="lbl">{t('newDraw')}</span>
                </button>
                <button type="button" data-sfx="toggle" title={t('powerMeterTitle')} aria-pressed={powers()} class="ed-toggle" classList={{ on: powers() }} onClick={() => setPowers((p) => !p)}>
                  <Icon name="zap" /><span class="lbl">{t('powerMeter')}</span>
                </button>
                <button type="button" onClick={() => { if (window.confirm(t('clearConfirm'))) commit(['.'.repeat(EDITOR_COLS)]); }}>
                  <Icon name="trash-2" /><span class="lbl">{t('clearBoard')}</span>
                </button>
              </div>
            </Show>
            <div class="grp">
              <Show when={readOnly()}>
                <button type="button" onClick={editCopy}><Icon name="copy" /><span class="lbl">{t('editCopy')}</span></button>
              </Show>
              <Show when={!readOnly() && signInEnabled()}>
                <button type="button" data-sfx="open" disabled={!solvable()} title={!solvable() ? t('checkNote') : signedIn() ? t('publishTitle') : t('publishSignIn')}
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
      <Show when={!readOnly()}><p class="hint">{t('editorHint')}</p></Show>
      <Show when={tips()}><EditorTips onClose={() => setTips(false)} /></Show>

      <Show when={publishing()}>
        <PublishDialog name={name().trim() || t('untitled')} rows={rows()} onClose={() => setPublishing(false)}
          onPublish={async (author) => { const lid = save(); return mine.publish(lid, author); }} />
      </Show>
    </>
  );
}

function PublishDialog(props: { name: string; rows: string[]; onClose: () => void; onPublish: (author: string) => Promise<PublishResult> }) {
  const known = (() => { try { return localStorage.getItem(AUTHOR_KEY); } catch { return null; } })();
  const [author, setAuthor] = createSignal(known ?? username() ?? '');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const picture = () => levelPicture({ id: 'publish:' + props.rows.join('|'), rows: props.rows, cols: EDITOR_COLS }, 240);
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

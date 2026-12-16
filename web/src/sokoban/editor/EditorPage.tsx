// The level editor: draw a level with the game's own tiles, save it (synced when signed in), check it with the
// solver, watch its best solution, play it and share it. A shared level opens read-only.
import { useBeforeLeave, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { signedIn, signInEnabled } from '../../shared/account';
import { BackLink } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { usePageClass } from '../../shared/page';
import { DIR_LIST, parseLevel, step } from '../core/engine.js';
import { setDeco, pixelRatio } from '../game/paint.js';
import { theme } from '../../shared/theme';
import { createRenderer } from '../game/renderer.js';
import { t, tr } from '../i18n';
import { Pips } from '../Stars';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { isKnownLayout } from '../state/known';
import { mine, type PublishResult } from '../state/mine';
import { leftHanded } from '../state/prefs';
import { generateRaw, type Generated } from '../state/endless';
import { GeneratingDialog } from '../GeneratingDialog';
import { SettingsDialog } from '../hub/SettingsDialog';
import type { EndlessSettings } from '../state/types';
import { levelPicture, tileSwatches } from './pictures';
import { centered, emptyRoom, GROUPS, MAX_H, MAX_W, MIN_SIZE, paint, resize, squared, tileName, TILES } from './tiles';

const AUTHOR_KEY = 'games.sokoban.author';
const HISTORY = 200;

/**
 * /sokoban/editor (a new level) and /sokoban/editor/<id>. Saving a new level gives it its address without starting the
 * editor again: while this page is open, that address counts as the one it was opened with.
 */
export function EditorPage() {
  usePageClass('editor', 'Sokoban');
  const params = useParams();
  const [alias, setAlias] = createSignal<Record<string, string>>({});
  const key = () => (params.id ? alias()[params.id] ?? params.id : 'new');
  return (
    <Show when={key()} keyed>
      {(_key) => <Editor id={params.id ?? null} onCreated={(id) => setAlias((a) => ({ ...a, [id]: key() }))} />}
    </Show>
  );
}

/** The engine's complaints, in the player's words. */
const GEN_KEY = 'games.sokoban.editorGen';

export function problemText(error: string): string {
  let m: RegExpMatchArray | null;
  if (error === 'no player') return t('err.noPlayer');
  if (error === 'no targets') return t('err.noTargets');
  if (error === 'already solved') return t('err.solved');
  if (error === 'the player starts in a laser beam') return t('err.beam');
  if (/teleporter \d needs exactly 2 tiles/.test(error)) return t('err.tele');
  if (/form a loop/.test(error)) return t('err.loop');
  if ((m = error.match(/^colour (\d): (\d+) targets but (\d+) boxes/))) {
    return t('err.colour', { c: m[1] === '0' ? t('col.0') : t('box.' + m[1]), t: m[2], b: m[3] });
  }
  if ((m = error.match(/^(\d+) targets but (\d+) boxes/))) return t('err.boxes', { t: m[1], b: m[2] });
  return error;
}

type Solution = { path: number[]; states: any[]; evs: any[]; pushes: number };

function Editor(props: { id: string | null; onCreated: (id: string) => void }) {
  const navigate = useNavigate();
  let id = props.id;
  const level = id ? mine.find(id) : null;
  if (id && !level) queueMicrotask(() => navigate('/sokoban#workshop', { replace: true }));
  // shared levels never change; a level shared from here turns read-only on the spot
  const readOnly = () => !!(id && mine.find(id)?.publishedAt);
  // made from a level the player did not build from scratch: its best solution is never shown (it would give away the
  // original's); copies from before the mark existed are recognised by their layout
  const copied = () => !!(id && mine.find(id)?.copied);
  if (id && level && !level.copied) {
    const lid = id;
    void isKnownLayout(level.rows).then((known) => { if (known) mine.markCopied(lid); });
  }

  const [name, setName] = createSignal(level?.name ?? '');
  const [rows, setRows] = createSignal(squared(level?.rows ?? emptyRoom()));
  const [saved, setSaved] = createSignal(level ? { name: level.name, rows: rows().join('\n') } : null);
  const dirty = () => !saved() || saved()!.rows !== rows().join('\n') || saved()!.name !== (name().trim() || t('untitled'));
  const [tool, setTool] = createSignal('#');
  const [past, setPast] = createSignal<string[][]>([]);
  const [future, setFuture] = createSignal<string[][]>([]);
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(rows()) ?? null);
  const [solution, setSolution] = createSignal<Solution | null>(null);
  const [at, setAt] = createSignal(0); // the move of the solution shown
  const [playing, setPlaying] = createSignal(false);
  const [publishing, setPublishing] = createSignal(false);
  const [hover, setHover] = createSignal(-1);
  const [genSetup, setGenSetup] = createSignal(false);
  const [generating, setGenerating] = createSignal<EndlessSettings | null>(null);
  const swatches = () => tileSwatches(TILES); // drawn again in the other theme
  const width = () => rows()[0].length, height = () => rows().length;

  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, grid!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;

  // ---- editing ----
  function commit(next: string[]) {
    if (next === rows() || next.join('\n') === rows().join('\n')) return;
    setPast((p) => [...p.slice(-HISTORY + 1), rows()]);
    setFuture([]);
    setRows(next);
  }
  const undo = () => {
    const p = past();
    if (!p.length || readOnly() || solution()) return;
    setFuture((f) => [rows(), ...f]);
    setPast(p.slice(0, -1));
    setRows(p[p.length - 1]);
  };
  const redo = () => {
    const f = future();
    if (!f.length || readOnly() || solution()) return;
    setPast((p) => [...p, rows()]);
    setFuture(f.slice(1));
    setRows(f[0]);
  };

  // one stroke (press, drag, release) is one step of the history
  let stroke: { start: string[]; tool: string; last: number } | null = null;
  function paintAt(cell: number) {
    if (!stroke || cell < 0 || cell === stroke.last) return;
    stroke.last = cell;
    setRows((r) => paint(r, cell % width(), Math.floor(cell / width()), stroke!.tool));
  }
  function onDown(e: PointerEvent) {
    if (readOnly() || solution() || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    grid.setPointerCapture?.(e.pointerId);
    stroke = { start: rows(), tool: e.button === 2 ? ' ' : tool(), last: -1 };
    paintAt(renderer!.cellAt(e.clientX, e.clientY));
  }
  function onMove(e: PointerEvent) {
    const cell = renderer?.cellAt(e.clientX, e.clientY) ?? -1;
    setHover(readOnly() || solution() ? -1 : cell);
    if (stroke && stroke.tool !== '@') paintAt(cell);
  }
  function onUp() {
    if (!stroke) return;
    const start = stroke.start;
    stroke = null;
    if (start.join('\n') !== rows().join('\n')) {
      setPast((p) => [...p.slice(-HISTORY + 1), start]);
      setFuture([]);
    }
  }
  const setSize = (w: number, h: number) => {
    if (w < MIN_SIZE || h < MIN_SIZE || w > MAX_W || h > MAX_H) return;
    commit(resize(rows(), w, h));
  };

  // ---- drawing ----
  function drawGrid() {
    if (!renderer || !grid) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = pixelRatio();
    grid.style.width = rect.width + 'px';
    grid.style.height = rect.height + 'px';
    grid.width = Math.round(rect.width * dpr);
    grid.height = Math.round(rect.height * dpr);
    const g = grid.getContext('2d');
    if (!g) return;
    const { tile, pad } = renderer.geometry();
    g.setTransform(dpr, 0, 0, dpr, dpr * pad, dpr * pad);
    if (solution()) return;
    g.strokeStyle = theme() === 'light' ? 'rgba(40, 50, 80, 0.16)' : 'rgba(232, 235, 243, 0.12)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= width(); x++) { g.moveTo(x * tile + 0.5, 0); g.lineTo(x * tile + 0.5, height() * tile); }
    for (let y = 0; y <= height(); y++) { g.moveTo(0, y * tile + 0.5); g.lineTo(width() * tile, y * tile + 0.5); }
    g.stroke();
    const h = hover();
    if (h >= 0 && !readOnly()) {
      g.strokeStyle = '#ffb547';
      g.lineWidth = 2;
      g.strokeRect((h % width()) * tile + 1, Math.floor(h / width()) * tile + 1, tile - 2, tile - 2);
    }
  }
  const showBoard = () => {
    if (!renderer) return;
    const L = parseLevel(rows());
    renderer.load(L, L.start, { intro: false, all: true });
    drawGrid();
  };

  // ---- checking ----
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(rows, (r) => {
    clearTimeout(checkTimer);
    const known = knownCheck(r);
    setResult(known ?? null);
    if (known) return;
    checkTimer = setTimeout(() => {
      void check(r, { replace: true }).then((res) => {
        if (res && rows() === r) setResult(res);
        // the saved layout learns its result too, even when it was saved before the check was done
        if (res && id && !readOnly()) mine.setCheck(id, r, stored(res));
      });
    }, 500);
  }));
  onCleanup(() => clearTimeout(checkTimer));
  const solvable = () => result()?.status === 'ok';
  // playable by its author, also without a solution (to try things out); not while it is incomplete
  const canPlay = createMemo(() => result()?.status !== 'invalid' && parseLevel(rows()).errors.length === 0);

  // ---- saving ----
  function save(): string {
    const nm = name().trim() || t('untitled');
    const r = rows();
    const known = knownCheck(r);
    if (!id) {
      const created = mine.create(nm, r, known ? stored(known) : undefined);
      id = created.id;
      props.onCreated(id);
      setSaved({ name: nm, rows: r.join('\n') });
      navigate(`/sokoban/editor/${id}`, { replace: true });
    } else {
      mine.update(id, nm, r);
      if (known) mine.setCheck(id, r, stored(known));
      setSaved({ name: nm, rows: r.join('\n') });
    }
    setName(nm);
    return id;
  }
  const play = () => { const lid = readOnly() ? id! : save(); navigate(`/sokoban/mine/${lid}`); };
  function editCopy() {
    const copy = mine.create(t('copyOf', { name: name() }), rows(), mine.find(id!)?.check, copied());
    navigate(`/sokoban/editor/${copy.id}`);
  }

  useBeforeLeave((e) => {
    if (readOnly() || !dirty() || e.defaultPrevented) return;
    // a brand-new level nobody touched is not worth a question
    if (!saved() && rows().join('\n') === emptyRoom().join('\n') && !name().trim()) return;
    e.preventDefault();
    setTimeout(() => { if (window.confirm(t('leaveConfirm'))) e.retry(true); }, 0);
  });
  const onUnload = (e: BeforeUnloadEvent) => { if (!readOnly() && dirty() && saved()) e.preventDefault(); };

  // ---- solution ----
  async function showSolution() {
    if (copied()) return;
    const res = await check(rows());
    if (!res) return;
    setResult(res);
    if (res.status !== 'ok') return;
    const L = parseLevel(rows());
    const states = [L.start], evs: any[] = [];
    for (const di of res.path) {
      const s = step(L, states[states.length - 1], di);
      if (!s) break;
      states.push(s.state);
      evs.push(s.ev);
    }
    setHover(-1);
    setSolution({ path: res.path, states, evs, pushes: res.pushes });
    setAt(0);
    renderer!.load(L, L.start, { intro: false, all: true });
    drawGrid();
  }
  function goTo(k: number) {
    const s = solution();
    if (!s || !renderer) return;
    k = Math.max(0, Math.min(s.path.length, k));
    const cur = at();
    if (k === cur) return;
    if (k === cur + 1) renderer.show(s.states[k], s.evs[cur], DIR_LIST[s.path[cur] & 3]);
    else if (k === cur - 1) renderer.show(s.states[k]);
    else renderer.load(parseLevel(rows()), s.states[k], { intro: false, all: true });
    setAt(k);
  }
  let playTimer: ReturnType<typeof setInterval> | undefined;
  createEffect(on(playing, (on) => {
    clearInterval(playTimer);
    if (!on) return;
    if (at() >= (solution()?.path.length ?? 0)) goTo(0);
    playTimer = setInterval(() => {
      const s = solution();
      if (!s || at() >= s.path.length) { setPlaying(false); return; }
      goTo(at() + 1);
    }, 260);
  }));
  onCleanup(() => clearInterval(playTimer));
  const closeSolution = () => { setPlaying(false); setSolution(null); showBoard(); };

  // ---- the page ----
  createEffect(on(rows, () => { if (!solution()) showBoard(); }, { defer: true }));
  createEffect(on(hover, () => drawGrid(), { defer: true }));
  createEffect(on(theme, () => drawGrid(), { defer: true }));

  function onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (!readOnly()) save(); return; }
    if ((e.target as HTMLElement)?.closest?.('input, textarea, .overlay')) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (solution() && e.key === 'ArrowRight') goTo(at() + 1);
    else if (solution() && e.key === 'ArrowLeft') goTo(at() - 1);
    else if (solution() && e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    else if (e.key === 'Escape' && solution()) closeSolution();
  }

  onMount(() => {
    setDeco(null, null); // the plain tiles: no holiday looks here
    renderer = createRenderer(canvas, stage);
    showBoard();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => drawGrid());
    observer?.observe(canvas);
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onUnload);
    onCleanup(() => {
      observer?.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onUnload);
      renderer?.destroy();
    });
  });

  // ---- generating (core/endless-gen.js, in the room set here) ----
  const GEN_MIN = 6;
  const canGenerate = () => width() >= GEN_MIN && height() >= GEN_MIN;
  const genSettings = (): EndlessSettings => {
    try {
      const s = JSON.parse(localStorage.getItem(GEN_KEY)!);
      if (s && typeof s.difficulty === 'string' && Array.isArray(s.feats)) return { size: 'medium', difficulty: s.difficulty, feats: s.feats };
    } catch { /* ignore */ }
    return { size: 'medium', difficulty: 'mixed', feats: [] };
  };
  function startGenerating(s: EndlessSettings) {
    try { localStorage.setItem(GEN_KEY, JSON.stringify({ difficulty: s.difficulty, feats: s.feats })); } catch { /* ignore */ }
    setGenSetup(false);
    setGenerating(s);
  }
  function generated(g: Generated) {
    setGenerating(null);
    commit(centered(g.rows, width(), height()));
  }

  const status = createMemo(() => {
    const r = result();
    if (!r) return { cls: 'busy', text: t('st.checking') };
    if (r.status === 'ok') return { cls: 'ok', text: t('st.ok', { n: r.par }) };
    return { cls: 'bad', text: t('st.' + r.status) };
  });

  return (
    <>
      <header>
        <BackLink href="/sokoban#workshop" label={t('tabWorkshop')} />
        {/* the level's name is the page's title, written in place; under it what the check found */}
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
              {(() => { const r = result() as Extract<CheckResult, { status: 'ok' }>; return <span class="level-tier" data-tier={r.tier} title={tr('label.', r.label)}><span class="tier-name">{tr('label.', r.label)}</span> <span class="pips"><Pips tier={r.tier} /></span></span>; })()}
            </Show>
            {/* solvable: the difficulty and a tick are enough, the full sentence is the tooltip */}
            <Show when={result()?.status === 'ok'} fallback={<span class="ed-check-text">{status().text}</span>}>
              <span class="ed-check-text" title={status().text}><Icon name="circle-check" /> {t('st.okShort', { n: (result() as { par: number }).par })}</span>
            </Show>
          </div>
        </div>
        <Show when={!readOnly()} fallback={<span class="head-spacer" aria-hidden="true" />}>
          <div class="grp ed-save">
            <button type="button" disabled={!dirty()} onClick={save} aria-label={dirty() ? t('save') : t('saved')}>
              <Icon name="save" /><span class="lbl" aria-hidden="true">{t('save')}</span>
            </button>
          </div>
        </Show>
      </header>

      <Show when={!readOnly()}>
        <div class="stats ed-size">
          <span>
            {t('width')}
            <button type="button" aria-label={`${t('width')} −`} disabled={width() <= MIN_SIZE} onClick={() => setSize(width() - 1, height())}>−</button>
            <b>{width()}</b>
            <button type="button" aria-label={`${t('width')} +`} disabled={width() >= MAX_W} onClick={() => setSize(width() + 1, height())}>+</button>
          </span>
          <span>
            {t('height')}
            <button type="button" aria-label={`${t('height')} −`} disabled={height() <= MIN_SIZE} onClick={() => setSize(width(), height() - 1)}>−</button>
            <b>{height()}</b>
            <button type="button" aria-label={`${t('height')} +`} disabled={height() >= MAX_H} onClick={() => setSize(width(), height() + 1)}>+</button>
          </span>
        </div>
      </Show>
      {/* always the same height, so problems coming and going do not move the board */}
      <ul class="ed-problems">
        <Show when={readOnly()}><li class="ed-note">{t('publishedNote')}</li></Show>
        <Show when={result()?.status === 'invalid'}>
          <For each={(result() as { errors: string[] }).errors}>{(e) => <li>{problemText(e)}</li>}</For>
        </Show>
      </ul>

      <div class="ed-main">
        <div class="ed-stage" ref={stage}>
          <div class="ed-board">
            <canvas ref={canvas} />
            <canvas ref={grid} class="ed-grid" classList={{ locked: readOnly() || !!solution() }}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
              onPointerLeave={() => { if (!stroke) setHover(-1); }} onContextMenu={(e) => e.preventDefault()} />
          </div>
        </div>

        <Show when={!readOnly() && !solution()}>
          <div class="ed-palette" role="radiogroup" aria-label={t('tool')}>
            <For each={GROUPS}>
              {(g) => (
                <div class="ed-group">
                  <div class="ed-group-name">{t(g.label)}</div>
                  <div class="ed-tiles">
                    <For each={g.tiles}>
                      {(ch) => (
                        <button type="button" role="radio" class="ed-tile" aria-checked={tool() === ch ? 'true' : 'false'}
                          title={tileName(ch)} aria-label={tileName(ch)} onClick={() => setTool(ch)}>
                          <Show when={swatches().get(ch)} fallback={<span class="ed-char">{ch === ' ' ? '·' : ch}</span>}>
                            <img src={swatches().get(ch)} alt="" draggable={false} />
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>

      {/* below the board, as in the game: two groups of buttons, each an icon over its label; mirrored for the left hand */}
      <Show when={solution()} fallback={
        <div class="playbar" classList={{ 'left-handed': leftHanded() }}>
          <div class="groups">
            <Show when={!readOnly()} fallback={<span />}>
              <div class="grp">
                <button type="button" disabled={!past().length} onClick={undo} title="Ctrl+Z" aria-label={t('undo')}>
                  <Icon name="undo-2" /><span class="lbl" aria-hidden="true">{t('undoShort')}</span>
                </button>
                <button type="button" disabled={!canGenerate()} title={canGenerate() ? t('genButtonTitle') : t('genTooSmall')} onClick={() => setGenSetup(true)}>
                  <Icon name="sparkles" /><span class="lbl">{t('generate')}</span>
                </button>
              </div>
            </Show>
            <div class="grp">
              <button type="button" disabled={!solvable() || copied()} title={copied() ? t('solutionCopied') : t('solutionTitle')}
                aria-label={t('solution')} onClick={() => void showSolution()}>
                <Icon name="route" /><span class="lbl" aria-hidden="true">{t('solutionShort')}</span>
              </button>
              <Show when={readOnly()}>
                <button type="button" onClick={editCopy} aria-label={t('editCopy')}><Icon name="copy" /><span class="lbl" aria-hidden="true">{t('editCopyShort')}</span></button>
              </Show>
              <Show when={!readOnly() && signInEnabled()}>
                <button type="button" disabled={!solvable()} title={!solvable() ? t('checkNote') : signedIn() ? t('publishTitle') : t('publishSignIn')}
                  onClick={() => setPublishing(true)}>
                  <Icon name="share-2" /><span class="lbl">{t('publish')}</span>
                </button>
              </Show>
              <button type="button" disabled={!canPlay()} title={solvable() ? undefined : t('playExperiment')} onClick={play}>
                <Icon name="play" /><span class="lbl">{t('play')}</span>
              </button>
            </div>
          </div>
        </div>
      }>
        {(s) => (
          <div class="playbar ed-solution" classList={{ 'left-handed': leftHanded() }}>
            <span class="ed-counter">{t('solutionMove', { k: at(), n: s().path.length })} · {t('solutionPushes', { n: s().pushes })}</span>
            <div class="groups">
              <div class="grp">
                <button type="button" aria-label={t('sol.start')} title={t('sol.start')} disabled={at() === 0} onClick={() => { setPlaying(false); goTo(0); }}>
                  <Icon name="skip-back" /><span class="lbl" aria-hidden="true">{t('solStart')}</span>
                </button>
                <button type="button" aria-label={t('sol.back')} title={t('sol.back')} disabled={at() === 0} onClick={() => { setPlaying(false); goTo(at() - 1); }}>
                  <Icon name="step-back" /><span class="lbl" aria-hidden="true">{t('solBack')}</span>
                </button>
                <button type="button" class="ed-playing" classList={{ on: playing() }} aria-label={t(playing() ? 'sol.pause' : 'sol.play')} title={t(playing() ? 'sol.pause' : 'sol.play')} onClick={() => setPlaying((p) => !p)}>
                  <Icon name={playing() ? 'pause' : 'play'} /><span class="lbl" aria-hidden="true">{t(playing() ? 'solPause' : 'solPlay')}</span>
                </button>
                <button type="button" aria-label={t('sol.next')} title={t('sol.next')} disabled={at() >= s().path.length} onClick={() => { setPlaying(false); goTo(at() + 1); }}>
                  <Icon name="step-forward" /><span class="lbl" aria-hidden="true">{t('solNext')}</span>
                </button>
              </div>
              <div class="grp">
                <button type="button" onClick={closeSolution} aria-label={readOnly() ? t('close') : t('solutionClose')}>
                  <Icon name="pencil" /><span class="lbl" aria-hidden="true">{readOnly() ? t('close') : t('solEdit')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>
      </div>
      <Show when={!readOnly()}><p class="hint">{t('eraseHint')}</p></Show>

      <Show when={genSetup()}>
        <SettingsDialog settings={genSettings()} room={{ w: width(), h: height() }} onCancel={() => setGenSetup(false)} onGenerate={startGenerating} />
      </Show>
      <Show when={generating()}>
        {(s) => <GeneratingDialog<Generated> settings={s()} generate={(g) => generateRaw({ ...g, w: width(), h: height() })}
          onDone={generated} onClose={() => setGenerating(null)} />}
      </Show>
      <Show when={publishing()}>
        <PublishDialog name={name().trim() || t('untitled')} rows={rows()} onClose={() => setPublishing(false)}
          onPublish={async (author) => {
            const lid = save();
            return mine.publish(lid, author);
          }} />
      </Show>
    </>
  );
}

function PublishDialog(props: { name: string; rows: string[]; onClose: () => void; onPublish: (author: string) => Promise<PublishResult> }) {
  const stored = (() => { try { return localStorage.getItem(AUTHOR_KEY) ?? ''; } catch { return ''; } })();
  const [author, setAuthor] = createSignal(stored);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const picture = () => levelPicture(props.rows, 260, 180);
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
          <button type="button" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</button>
          <Show when={signedIn()}>
            <button type="button" class="primary" disabled={busy()} onClick={() => void go()}><Icon name="share-2" /> {t('publishGo')}</button>
          </Show>
        </div>
      </div>
    </div>
  );
}

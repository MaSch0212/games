// The Jewels level editor, for the Workshop, in the frame all editors share (shared/edit/): the board drawn by the game's
// own renderer, everything the campaign has to place on it, and the level's goals, size and kinds of jewels. Every change
// is checked in a worker (core/check.js): whether the level can be won, its moves, star lines and difficulty. A level
// that can be won can be played and shared.
import { createEffect, createMemo, createSignal, Index, on, onCleanup, onMount } from 'solid-js';
import { username } from '../../shared/account';
import { useEditor, type EditStore } from '../../shared/edit/editor';
import { EditFrame } from '../../shared/edit/EditFrame';
import { EditRoute } from '../../shared/edit/EditRoute';
import type { EditResult } from '../../shared/edit/Problems';
import { strokes, type Press } from '../../shared/edit/strokes';
import type { ToolGroup } from '../../shared/edit/ToolSheet';
import { usePageClass } from '../../shared/page';
import { touchScreen } from '../../shared/prefs';
import { COLORS, EMPTY, withColor } from '../core/cells.js';
import { loadLevel } from '../core/engine.js';
import { createRenderer, EDGE } from '../game/renderer.js';
import { t, tr } from '../i18n';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { copyLayout, layoutKey, mine, type JewelCheck } from '../state/mine';
import { blank, cellsOf, cleared, isClear, isPuzzle, withCells, type Cell, type Draft } from './grid';
import { howCards } from './how';
import { Settings } from './Settings';
import { SharePicture } from './SharePicture';
import { toolPicture } from './ToolPic';
import { brush, groupsFor, nextLevel, type ToolId } from './tools';
import './editor.css';

const randomSeed = () => (Math.random() * 0x100000000) >>> 0;
const CHECK_AFTER = 500; // ms without a change
const FUSE = 12; // moves, until another number is chosen

const found = (l: Draft) => { const known = knownCheck(l); return known && stored(known); };
const store: EditStore<Draft> = {
  find: (id) => { const l = mine.find(id); return l && { name: l.name, level: copyLayout(l), shared: !!l.publishedAt }; },
  create: (name, l) => mine.create(name, l, found(l)).id,
  update: (id, name, l) => {
    mine.update(id, name, l);
    const known = found(l);
    if (known) mine.setCheck(id, l, known);
  },
  copy: (id, name) => { const l = mine.find(id)!; return mine.create(name, l, l.check, true).id; },
  publish: (id, author) => mine.publish(id, author),
};

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  return <EditRoute back={{ href: '/jewels#workshop', label: t('tabWorkshop') }} has={(id) => !!mine.find(id)}>{(id, made) => <Editor id={id} made={made} />}</EditRoute>;
}

function Editor(props: { id?: string; made: (id: string) => void }) {
  const ed = useEditor<Draft>({ path: '/jewels', id: props.id, made: props.made, store, blank: () => blank(randomSeed()) });
  const puzzle = createMemo(() => isPuzzle(ed.level())), colors = createMemo(() => ed.level().colors);

  // ---- the tools ----
  const [tool, setTool] = createSignal<ToolId>(puzzle() ? 'a' : '*'), [fuse, setFuse] = createSignal(FUSE);
  const nameOf = (id: ToolId) => (id === '*' ? t('tool.any') : id.length === 1 ? t(`jewel.${id}`) : t(`tool.${id}`));
  const groups = createMemo((): ToolGroup[] => groupsFor(puzzle(), colors()).map((g) => ({
    id: g.id, name: t(`tools.${g.id}`), tools: g.tools.map((id) => ({ id, name: nameOf(id), picture: () => toolPicture(id, fuse()) })),
  })));
  // a tool that is no longer there gives way to the first
  createEffect(() => { const all = groups().flatMap((g) => g.tools.map((x) => x.id)); if (tool() !== 'erase' && !all.includes(tool())) setTool(all[0] as ToolId); });

  // ---- the board ----
  let box!: HTMLDivElement, stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  const [unit, setUnit] = createSignal(0);
  const L = createMemo(() => loadLevel(ed.level()));
  // the jewels only the level's start draws have a "?"; what lies on one is shown on the palest jewel
  const open = createMemo(() => new Set<number>(L().open));
  const state = () => ({ cells: Int16Array.from(L().start, (v: number, i) => (open().has(i) && v !== EMPTY ? withColor(v, COLORS) : v)), frost: L().frost });
  const shape = createMemo(() => ed.level().rows.map((r) => r.match(/../g)!.map((c) => (c === '##' ? '#' : '.')).join('')).join('|')); // its size and gaps: another tray
  onMount(() => {
    createEffect(on(shape, () => {
      renderer?.destroy();
      renderer = createRenderer(canvas, stage, L(), { silent: true, bare: true, onSize: (s: { unit: number }) => setUnit(s.unit) });
      renderer.load(state());
    }));
    createEffect(on(ed.level, () => renderer!.load(state()), { defer: true }));
  });
  onCleanup(() => renderer?.destroy());

  // ---- drawing: one stroke is one step ----
  let stroke: { last: number; level: number; id: ToolId; cells: Cell[] } | null = null;
  const cellAt = (p: Press) => { const r = box.getBoundingClientRect(); return renderer?.cellAt(p.x + r.left, p.y + r.top) ?? -1; };
  function paint(p: Press) {
    const at = cellAt(p);
    if (!stroke || at < 0 || at === stroke.last) return;
    stroke.last = at;
    const next = brush(stroke.id, stroke.cells[at], { level: stroke.level, fuse: fuse(), puzzle: puzzle() });
    if (next.text === stroke.cells[at].text && next.frost === stroke.cells[at].frost) return;
    stroke.cells[at] = next;
    ed.history.draw(withCells(ed.level(), stroke.cells));
  }
  onMount(() => onCleanup(strokes(box, {
    down: (p) => {
      const at = cellAt(p);
      if (ed.shared() || at < 0) return null;
      const id = p.erase ? 'erase' : tool(), cells = cellsOf(ed.level());
      stroke = { last: -1, level: nextLevel(id, cells[at]), id, cells };
      paint(p);
      return 'draw';
    },
    move: paint,
    up: () => { stroke = null; ed.history.end(); },
    cancel: () => { stroke = null; ed.history.cancel(); },
  })));

  // ---- checking ----
  /** what the saved level is known to be, until it is checked again */
  const kept = (l: Draft): Extract<JewelCheck, { status: 'ok' }> | null => {
    const id = ed.id(), saved = id ? mine.find(id) : null;
    return saved?.check?.status === 'ok' && layoutKey(saved) === layoutKey(l) ? saved.check : null;
  };
  const [checked, setChecked] = createSignal<CheckResult | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(ed.level, (level) => {
    clearTimeout(timer);
    const known = knownCheck(level);
    setChecked(known ?? kept(level));
    if (known) return;
    timer = setTimeout(() => {
      void check(level, { replace: true }).then((res) => {
        if (!res) return;
        if (ed.level() === level) setChecked(res);
        const id = ed.id();
        if (id && !ed.shared()) mine.setCheck(id, level, stored(res));
      });
    }, CHECK_AFTER);
  }));
  onCleanup(() => clearTimeout(timer));
  const solvable = () => checked()?.status === 'ok';
  const moves = (n: number) => t(n === 1 ? 'movesN1' : 'movesN', { n });
  const result = createMemo((): EditResult => {
    const r = checked();
    if (!r) return { state: 'busy' };
    if (r.status === 'ok') return { state: 'ok', text: moves(r.moves), badge: r.craft ? { n: r.craft, says: t(r.craft === 1 ? 'goal.craft1' : 'goal.craft', { n: r.craft }) } : undefined, tier: r.tier, tierName: tr('label.', r.label) };
    if (r.status === 'invalid') return { state: 'bad', problems: ('errors' in r ? r.errors : []).map((e) => t(`err.${e}`)) };
    return { state: 'bad', text: t(`st.${r.status}`), problems: [t(`why.${r.status}`)] };
  });

  return (
    <EditFrame game="jewels" back={{ href: '/jewels#workshop', label: t('tabWorkshop') }} editor={ed} result={result()}
      groups={groups()} tool={tool()} onTool={(id) => setTool(id as ToolId)} eraser="erase" named toolsTitle={t('toolsAll')} first={puzzle() ? ['a', 'b', 'c', 'd', 'e', 'empty'] : ['*', 'a', 'b', 'c', 'frost', 'stone']}
      play={solvable() ? 'yes' : 'no'} share={{ ready: solvable(), picture: () => <SharePicture level={ed.level()} />, authorKey: 'games.jewels.author', author: username() ?? undefined }}
      onClear={() => ed.history.commit(cleared(ed.level()))} clearable={!isClear(ed.level())}
      more={puzzle() ? [] : [{ icon: 'shuffle', name: t('shuffleJewels'), onClick: () => ed.history.commit({ ...ed.level(), seed: randomSeed() }) }]}
      extra={<Settings level={ed.level()} onChange={ed.history.commit} onDraw={ed.history.draw} onEnd={ed.history.end} fuse={fuse()} onFuse={setFuse} />}
      how={{ key: 'games.jewels.editorTips', cards: howCards(), auto: touchScreen() }}>
      <div class="jewels-edit" ref={box} data-still={ed.shared() ? '' : undefined}>
        <div class="jewels-edit-stage" ref={stage}>
          <div class="jewels-edit-sheet" style={{ '--unit': `${unit()}px`, '--edge': EDGE, '--cols': L().cols }}>
            <canvas ref={canvas} role="img" aria-label={t('board')} />
            <div class="jewels-edit-any" aria-hidden="true"><Index each={Array.from(L().start as ArrayLike<number>)}>{(v, i) => <i classList={{ 'jewels-edit-marked': v() !== EMPTY }}>{open().has(i) ? '?' : ''}</i>}</Index></div>
          </div>
        </div>
      </div>
    </EditFrame>
  );
}

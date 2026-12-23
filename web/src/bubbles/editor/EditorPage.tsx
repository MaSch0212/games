// The Bubbles level editor, for the Workshop, in the frame all editors share (shared/edit/): a board of 11 columns drawn
// by the game's own renderer, the colours and every kind of bubble the campaign has, another draw of the bubbles to
// shoot and the power meter. Every change is checked in a worker (core/check.js): whether the level can be played, its
// par, shot limit, star lines and difficulty. A level that can be cleared can be played and shared.
import { createEffect, createMemo, createSignal, on, onCleanup, onMount } from 'solid-js';
import { username } from '../../shared/account';
import { useEditor, type EditStore } from '../../shared/edit/editor';
import { EditFrame } from '../../shared/edit/EditFrame';
import { EditRoute } from '../../shared/edit/EditRoute';
import type { EditResult } from '../../shared/edit/Problems';
import { strokes, type Press } from '../../shared/edit/strokes';
import type { ToolGroup } from '../../shared/edit/ToolSheet';
import { Icon } from '../../shared/Icon';
import { playLayout } from '../../shared/layout';
import { usePageClass } from '../../shared/page';
import { touchScreen } from '../../shared/prefs';
import { theme } from '../../shared/theme';
import { Toggle } from '../../shared/ui/Toggle';
import { EDITOR_COLS, editorDef, MAX_ROWS } from '../core/check.js';
import { COLORS, initialState, loadLevel } from '../core/engine.js';
import { createRenderer } from '../game/renderer.js';
import { t, tr } from '../i18n';
import { check, knownCheck, stored, type CheckResult } from '../state/checker';
import { mine, type BubbleCheck } from '../state/mine';
import { cellsOf, emptyRow, EMPTY, isEmpty, rowsOf, rowsShown, unitFor, viewFor, type Draft } from './grid';
import { howCards } from './how';
import { SharePicture } from './SharePicture';
import { COLOURED, cycled, PLAIN, toolOf, toolPictures, toolValue, type ToolId } from './tools';
import './editor.css';

const randomSeed = () => (Math.random() * 0x100000000) >>> 0;
const CHECK_AFTER = 500; // ms without a change
const SIDES = 28; // px beside the board on larger screens, for its shadow and the bar that scrolls

const found = (l: Draft) => { const known = knownCheck(l); return known && stored(known); };
const store: EditStore<Draft> = {
  find: (id) => { const l = mine.find(id); return l && { name: l.name, level: { rows: l.rows, seed: l.seed, powers: !!l.powers }, shared: !!l.publishedAt }; },
  create: (name, l) => mine.create(name, l.rows, l.seed, l.powers, found(l)).id,
  update: (id, name, l) => {
    mine.update(id, name, l.rows, l.seed, l.powers);
    const known = found(l);
    if (known) mine.setCheck(id, l, known);
  },
  copy: (id, name) => { const l = mine.find(id)!; return mine.create(name, l.rows, l.seed, !!l.powers, l.check, true).id; },
  publish: (id, author) => mine.publish(id, author),
};

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  return <EditRoute back={{ href: '/bubbles#workshop', label: t('tabWorkshop') }} has={(id) => !!mine.find(id)}>{(id, made) => <Editor id={id} made={made} />}</EditRoute>;
}

function Editor(props: { id?: string; made: (id: string) => void }) {
  const ed = useEditor<Draft>({ path: '/bubbles', id: props.id, made: props.made, store, blank: () => ({ rows: EMPTY, seed: randomSeed(), powers: false }) });
  const change = (part: Partial<Draft>) => ed.history.commit({ ...ed.level(), ...part });

  // ---- the tools: a colour, and a kind of bubble that takes it or has none ----
  const [tool, setTool] = createSignal<ToolId>('bubble'), [colour, setColour] = createSignal(1);
  let coloured: ToolId = 'bubble'; // the kind last used that takes a colour
  const pickTool = (id: ToolId) => { if (COLOURED.includes(id)) coloured = id; setTool(id); };
  // whoever picks a colour wants to place it: a stone or the eraser gives way
  const pickColour = (id: string) => { setColour(Number(id)); if (!COLOURED.includes(tool())) setTool(coloured); };
  const pictures = createMemo(() => toolPictures(colour(), theme()));
  const kinds = (ids: ToolId[]) => ids.map((id) => ({ id, name: t(`kind.${id}`), picture: () => pictures()[id] }));
  const colours = Array.from({ length: COLORS }, (_, k) => ({ id: `${k + 1}`, name: t(`colour.${k + 1}`), picture: () => toolPictures(k + 1, theme()).bubble }));
  const groups: ToolGroup[] = [
    { id: 'colour', name: t('colour'), tools: colours, own: { get value() { return `${colour()}`; }, onPick: pickColour }, columns: { tablet: 2, 'tablet-side': 6, desktop: 6 } },
    { id: 'coloured', name: t('kindsColoured'), tools: kinds(COLOURED) },
    { id: 'plain', name: t('kindsPlain'), tools: kinds(PLAIN) },
  ];

  // ---- the board: as large as its place allows, whatever the level's height; a tall one scrolls ----
  let box!: HTMLDivElement, stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  const [size, setSize] = createSignal({ width: 0, height: 0 }, { equals: (a, b) => a.width === b.width && a.height === b.height });
  const phone = () => playLayout() === 'phone' || playLayout() === 'phone-side';
  const unit = createMemo(() => unitFor(size().width - (phone() ? 0 : SIDES), size().height));
  // in the middle of a stroke the board may grow, but not shrink under the finger
  const shown = createMemo<number>((was) => {
    const rows = rowsShown(ed.level().rows.length, size().height, unit());
    return ed.history.drawing() ? Math.max(was, rows) : rows;
  }, 0);
  const load = (rows: string[]) => loadLevel({ ...editorDef({ ...ed.level(), rows }), shots: 0, view: viewFor(shown(), size().height, unit()), height: shown() + 2 });
  const board = createMemo(() => ({ unit: unit(), L: load(Array.from({ length: shown() }, (_, r) => emptyRow(r))) }), undefined, { equals: (a, b) => a.unit === b.unit && a.L.H === b.L.H && a.L.view === b.L.view });
  const state = () => ({ ...initialState(load(rowsOf(cellsOf(ed.level().rows, shown()), shown()))), top: 0 });
  onMount(() => {
    const measure = () => setSize({ width: box.clientWidth, height: box.clientHeight });
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(box);
      onCleanup(() => ro.disconnect());
    }
    createEffect(on(board, (b) => {
      renderer?.destroy();
      renderer = createRenderer(canvas, stage, b.L, { silent: true, follow: false, unit: b.unit });
      renderer.load(state());
    }));
    createEffect(on(ed.level, () => renderer?.show(state()), { defer: true }));
  });
  onCleanup(() => renderer?.destroy());

  // ---- drawing: one stroke is one step ----
  let stroke: { last: number; cells: number[] } | null = null;
  const cellAt = (p: { x: number; y: number }) => { const r = box.getBoundingClientRect(); return renderer?.cellAt(p.x + r.left, p.y + r.top) ?? -1; };
  function paint(p: Press, tap: boolean) {
    const cell = cellAt(p);
    if (!stroke || cell < 0 || cell === stroke.last) return;
    stroke.last = cell;
    const v = stroke.cells[cell] ?? 0, id = p.erase ? 'erase' : tool();
    // a tap on a special of the chosen kind changes it (its line, its shots, its other colour)
    const next = (tap && v && toolOf(v) === id ? cycled(v) : null) ?? toolValue(id, colour());
    if (next === v) return;
    stroke.cells[cell] = next;
    ed.history.draw({ ...ed.level(), rows: rowsOf(stroke.cells, shown()) });
  }
  onMount(() => onCleanup(strokes(box, {
    // beside the cells (the walls, the floor) and on a shared level a drag scrolls
    down: (p) => {
      if (ed.shared() || cellAt(p) < 0) return 'move';
      stroke = { last: -1, cells: cellsOf(ed.level().rows, shown()) };
      paint(p, true);
      return 'draw';
    },
    move: (p) => paint(p, false),
    up: () => { stroke = null; ed.history.end(); },
    cancel: () => { stroke = null; ed.history.cancel(); },
    pan: (_, dy) => { stage.scrollTop -= dy; },
  })));

  // ---- checking ----
  /** what the saved level is known to be, until it is checked again */
  const kept = (l: Draft): Extract<BubbleCheck, { status: 'ok' }> | null => {
    const id = ed.id(), saved = id ? mine.find(id) : null;
    return saved?.check?.status === 'ok' && saved.seed === l.seed && !!saved.powers === l.powers && saved.rows.join() === l.rows.join() ? saved.check : null;
  };
  const [checked, setChecked] = createSignal<CheckResult | Extract<BubbleCheck, { status: 'ok' }> | null>(null);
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
  const result = createMemo((): EditResult => {
    const r = checked();
    if (!r) return { state: 'busy' };
    if (r.status === 'ok') return { state: 'ok', text: t('checkResult', { par: r.par, shots: r.shots }), short: t('checkShort', { shots: r.shots }), tier: r.tier, tierName: tr('label.', r.label) };
    if (r.status === 'invalid') return { state: 'bad', problems: ('errors' in r ? r.errors : []).map((e) => t(`err.${e}`, { n: MAX_ROWS })) };
    return { state: 'bad', text: t(`st.${r.status}`), problems: [t(`why.${r.status}`)] };
  });

  return (
    <EditFrame game="bubbles" back={{ href: '/bubbles#workshop', label: t('tabWorkshop') }} editor={ed} result={result()}
      groups={groups} tool={tool()} onTool={(id) => pickTool(id as ToolId)} eraser="erase" named toolsTitle={t('kindsAll')} kind={t('kind')} first={['bubble']}
      play={solvable() ? 'yes' : 'no'} share={{ ready: solvable(), picture: () => <SharePicture rows={ed.level().rows} />, authorKey: 'games.bubbles.author', author: username() ?? undefined }}
      onClear={() => change({ rows: EMPTY })} clearable={!isEmpty(ed.level().rows)}
      more={[{ icon: 'shuffle', name: t('shuffle'), onClick: () => change({ seed: randomSeed() }) }]}
      extra={<div class="bubbles-edit-power"><Icon name="zap" class="ui-i" /><span><b>{t('powerMeter')}</b><small>{t('powerMeterText')}</small></span><Toggle label={t('powerMeter')} on={ed.level().powers} onChange={(powers) => change({ powers })} /></div>}
      how={{ key: 'games.bubbles.editorTips', cards: howCards(), auto: touchScreen() }}>
      <div class="bubbles-edit" ref={box} data-still={ed.shared() ? '' : undefined}>
        {/* a press on the bar that scrolls is no stroke */}
        <div class="bubbles-edit-stage" ref={stage} on:pointerdown={(e) => { if (e.target === stage && e.offsetX >= stage.clientWidth) e.stopPropagation(); }}>
          <canvas ref={canvas} role="img" aria-label={t('board')} />
        </div>
      </div>
    </EditFrame>
  );
}

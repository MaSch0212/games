// The level editor (/marbles/editor and /marbles/editor/<id>): the board is drawn as the game shows it, the app deals
// trays that fit the boxes (they can be dragged into another order and changed one by one), the solver checks the level and its best solution can be played. Everything round the board, saving, playing and
// sharing is the shared frame's (shared/edit/); what the tools do is in tools.ts and trays.ts.
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show, untrack } from 'solid-js';
import { between } from '../../crates/editor/view';
import { username } from '../../shared/account';
import { EditFrame } from '../../shared/edit/EditFrame';
import { EditRoute } from '../../shared/edit/EditRoute';
import { useEditor, type EditStore } from '../../shared/edit/editor';
import { GenerateDialog, type GenerateOptions } from '../../shared/edit/GenerateDialog';
import type { EditResult } from '../../shared/edit/Problems';
import type { Solution as Player } from '../../shared/edit/SolutionPlayer';
import { strokes, type Press } from '../../shared/edit/strokes';
import type { ToolGroup } from '../../shared/edit/ToolSheet';
import { usePageClass } from '../../shared/page';
import { Button } from '../../shared/ui/Button';
import { theme } from '../../shared/theme';
import { MAX_BOXES, readLane } from '../core/board.js';
import { LABELS } from '../core/classify.js';
import type { Layout, Tap } from '../core/types';
import { levelPicture } from '../game/level-picture';
import { drawCoupling, drawField, drawTray, fieldBox, geometryOf, LANE, STEP, viewOfLayout } from '../game/paint';
import { t, tr } from '../i18n';
import { check, keyOf, knownCheck, stored, type CheckResult } from '../state/checker';
import { fill } from '../state/fill';
import { mine } from '../state/mine';
import { extraPictures, extras } from '../ui/extras';
import { howCards } from './how';
import { beltPicture, lanesPicture, toolPicture, toolSign, trayPicture } from './pictures';
import { Playback } from './Playback';
import { blank, boxAt, cellCount, COLOUR_IDS, COLOURED, COVERS, coverAt, cropped, type Dealing, dealingOf, dealt, draw, faults, FIELD, isTap, LANES, MIN_FILL, MIXES, MOST_GIVEN, N, ON_BOXES, ROOMS, sheetOf, type Stroke, tap, type ToolId, TRAYS } from './tools';
import { isTrayTool, mended, moveTray, type Refused, type Spot, tapTray, TRAY_TOOLS } from './trays';
import './editor.css';

const CHECK_AFTER = 400; // ms from the last change to its check
const MOST_CELL = 58; // px
/** Rows of trays shown below the sheet, and the cells they take. */
const TRAY_ROWS = 4, BELOW = 3.2;
const BACK = () => ({ href: '/marbles#workshop', label: t('tabWorkshop') });

export function EditorPage() {
  usePageClass('editor', t('editorTitle'));
  return <EditRoute back={BACK()} has={(id) => !!mine.find(id)}>{(id, made) => <Editor id={id} made={made} />}</EditRoute>;
}

const known = (l: Layout) => { const r = knownCheck(l); return r && stored(r); };
/** The editor's levels lie on their sheet (tools.ts); what is kept is the level without it. */
const store: EditStore<Layout> = {
  find: (id) => { const l = mine.find(id); return l && { name: l.name, level: sheetOf(l), shared: !!l.publishedAt }; },
  create: (name, sheet) => { const l = cropped(sheet); return mine.create(name, l, known(l)).id; },
  update(id, name, sheet) {
    const l = cropped(sheet), c = known(l);
    mine.update(id, name, l);
    if (c) mine.setCheck(id, l, c);
  },
  copy: (id, name) => { const l = mine.find(id)!; return mine.create(name, l, l.check, true).id; },
  publish: (id, author) => mine.publish(id, author),
};

function Editor(props: { id?: string; made: (id: string) => void }) {
  const ed = useEditor<Layout>({ path: '/marbles', id: props.id, made: props.made, store, blank });
  const sheet = ed.level, level = createMemo(() => cropped(sheet()), undefined, { equals: (a, b) => keyOf(a) === keyOf(b) });
  const [message, setMessage] = createSignal<string | null>(null);

  // ---- the tools ----
  const [tool, setTool] = createSignal<ToolId>('box'), [colour, setColour] = createSignal(1);
  let coloured: ToolId = 'box';
  const pickTool = (id: ToolId) => { if (COLOURED.includes(id)) coloured = id; setTool(id); };
  // whoever picks a colour wants to use it: a lock or the eraser gives way
  const pickColour = (id: string) => { setColour(Number(id)); if (!COLOURED.includes(tool())) setTool(coloured); };
  const kinds = (ids: ToolId[]) => ids.map((id) => ({ id, name: t(`tool.${id}`), about: id === 'erase' ? undefined : t(`about.${id}`), picture: () => toolSign(id, colour()) }));
  // ---- the trays: the app deals them ----
  const [dealing, setDealing] = createSignal<Dealing>(dealingOf(level()));
  // an order made by hand (or saved) stays when the boxes change, as far as the trays still fit; Undo brings the dealt one back, and it is dealt again
  const own = new Set<string>(props.id ? [level().lanes.join()] : []), keepOwn = (l: Layout) => { own.add(l.lanes.join()); return l; };
  const withTrays = (l: Layout) => (l.lanes.length && own.has(l.lanes.join()) ? keepOwn(mended(l)) : dealt(l, dealing()));
  function deal(change: Partial<Dealing>) { const d = { ...dealing(), ...change }; setDealing({ ...d, seed: d.seed + 1 }); ed.history.commit(dealt(sheet(), dealing(), true)); }
  const MIXED: Record<Dealing['mix'], number[][]> = { low: [[1, 1, 1], [2, 2, 2], [4, 4, 4]], mid: [[1, 1, 2], [2, 4, 4], [4, 2, 1]], high: [[1, 2, 4], [4, 1, 2], [2, 4, 1]] };
  const three = { tablet: 3, 'tablet-side': 3, desktop: 3 };
  const groups: ToolGroup[] = [
    { id: 'colour', name: t('colour'), tools: COLOUR_IDS.map((id) => ({ id, name: t(`colour.${id}`), picture: () => toolPicture('box', Number(id)) })), own: { get value() { return `${colour()}`; }, onPick: pickColour }, columns: { tablet: 3, 'tablet-side': 5, desktop: 5 } },
    { id: 'field', name: t('group.field'), tools: kinds(FIELD) },
    { id: 'boxes', name: t('group.box'), tools: kinds(ON_BOXES) },
    { id: 'covers', name: t('group.cover'), tools: kinds(COVERS) },
    { id: 'tray', name: t('group.tray'), tools: kinds(TRAY_TOOLS), columns: { tablet: 4, 'tablet-side': 4, desktop: 4 } },
    { id: 'room', name: t('group.room'), tools: ROOMS.map((id) => ({ id, name: String(Number(id) * 3), full: t('marblesN', { n: Number(id) * 3 }), picture: () => beltPicture(Number(id)) })), own: { get value() { return `${sheet().room}`; }, onPick: (id) => ed.history.commit({ ...sheet(), room: Number(id) }) }, columns: { tablet: 3, 'tablet-side': 5, desktop: 5 } },
    { id: 'lanes', name: t('group.lanes'), tools: LANES.map((id) => ({ id, name: id, full: t('lanesN', { n: id }), picture: () => lanesPicture(Number(id), [[1, 2], [2, 1]]) })), own: { get value() { return `${dealing().lanes}`; }, onPick: (id) => deal({ lanes: Number(id) }) }, columns: { tablet: 4, 'tablet-side': 4, desktop: 4 } },
    { id: 'mix', name: t('group.mix'), tools: MIXES.map((id) => ({ id, name: t(`mix.${id}`), about: t('about.mix'), picture: () => lanesPicture(3, MIXED[id]) })), own: { get value() { return dealing().mix; }, onPick: (id) => deal({ mix: id as Dealing['mix'] }) }, columns: three },
    { id: 'trays', name: t('group.trays'), tools: TRAYS.map((id) => ({ id, name: t(`trays.${id}`), about: t(`about.trays.${id}`), picture: () => trayPicture(id) })), own: { get value() { return dealing().trays; }, onPick: (id) => deal({ trays: id as Dealing['trays'] }) }, columns: { tablet: 4, 'tablet-side': 4, desktop: 4 } },
  ];

  // ---- checking ----
  const [result, setResult] = createSignal<CheckResult | null>(knownCheck(level()) ?? null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(level, (l) => {
    clearTimeout(timer);
    const before = knownCheck(l);
    setResult(before ?? null);
    if (before) return;
    timer = setTimeout(() => {
      void check(l, { replace: true }).then((res) => {
        if (!res) return;
        if (level() === l) setResult(res);
        // the saved level learns its result too, even when it was saved before the check was done
        const id = ed.id();
        if (id && !ed.shared()) mine.setCheck(id, l, stored(res));
      });
    }, CHECK_AFTER);
  }));
  onCleanup(() => clearTimeout(timer));
  const solvable = () => result()?.status === 'ok';
  const said = createMemo((): EditResult => {
    const r = result();
    if (!r) return { state: 'busy' };
    if (r.status === 'ok') { const moves = r.par === 1 ? t('marbles1') : t('marblesN', { n: r.par }); return { state: 'ok', text: t('checkResult', { n: r.par }), short: moves, tier: r.tier, tierName: tr('label.', r.label) }; }
    if (r.status === 'invalid') return { state: 'bad', problems: faults(level()).map((e) => t(`err.${e}`, { n: MAX_BOXES })) };
    return { state: 'bad', text: t(`st.${r.status}`), problems: [t(`why.${r.status}`)] };
  });

  // ---- its best solution ----
  const [solution, setSolution] = createSignal<{ level: Layout; taps: Tap[] } | null>(null), [at, setAt] = createSignal(0);
  function showSolution() {
    const id = ed.id(), r = result();
    if (id && mine.find(id)?.copied) { setMessage(t('solutionCopied')); return; }
    if (r?.status !== 'ok') return;
    setAt(0);
    setSolution({ level: level(), taps: r.solution });
  }
  const player = (): Player | null => { const s = solution(); return s && { moves: s.taps.length, at: at(), onAt: setAt, pace: 1900, onClose: () => setSolution(null) }; };
  const draws = () => !ed.shared() && !solution();

  // ---- a level made on the board that is drawn ----
  const [generating, setGenerating] = createSignal(false), [options, setOptions] = createSignal<GenerateOptions>({ mode: 'mix', off: [], pick: [], range: [0, 1] });
  const make = (o: GenerateOptions) => { const job = fill(level(), o); return { promise: job.promise.then((made) => made && sheetOf(made)), cancel: job.cancel }; };

  return (
    <EditFrame game="marbles" back={BACK()} editor={ed} result={said()} groups={groups} tool={tool()} onTool={(id) => pickTool(id as ToolId)} eraser="erase" named toolsTitle={t('toolsAll')} kind={t('toolKind')} first={['box', 'empty', 'plate']}
      play={solvable() ? 'yes' : 'no'} share={{ ready: solvable(), picture: () => <img src={levelPicture(level(), 306, 176)} alt="" />, authorKey: 'games.marbles.author', author: username() ?? undefined }}
      onGenerate={() => { if (cellCount(level()) < MIN_FILL) setMessage(t('fillSmall', { n: MIN_FILL })); else setGenerating(true); }}
      solution={{ ready: solvable(), onOpen: showSolution }} player={player()} more={[{ name: t('dealAgain'), icon: 'shuffle', disabled: !level().lanes.length, onClick: () => deal({}) }]}
      onClear={() => ed.history.commit(blank())} clearable={keyOf(sheet()) !== keyOf(blank())}
      how={{ key: 'games.marbles.editorTips', cards: howCards(), auto: true }} message={message()} onMessage={() => setMessage(null)}>
      <Show when={solution()} keyed fallback={<Board sheet={sheet()} still={!draws()} drawing={ed.history.drawing()} tool={tool()} colour={colour()} label={t('board')}
        onDraw={(l) => ed.history.draw(l)} onTap={(l) => ed.history.commit(withTrays(l))} onEnd={() => { ed.history.draw(withTrays(sheet())); ed.history.end(); }} onCancel={() => ed.history.cancel()} onTrays={(l) => ed.history.commit(keepOwn(l))} say={setMessage} />}>
        {(s) => <Playback level={s.level} taps={s.taps} at={at()} />}
      </Show>
      <Show when={generating()}>
        <GenerateDialog of={{ tiers: LABELS.map((x: string) => t('label.' + x)), features: extras, pictures: extraPictures, text: t('fillText') }} value={options()} onValue={setOptions} make={make}
          onDone={(next) => { ed.history.commit(next); setDealing(dealingOf(next)); setGenerating(false); }} onClose={() => setGenerating(false)} />
      </Show>
    </EditFrame>
  );
}

type BoardProps = {
  sheet: Layout; still: boolean; drawing: boolean; tool: ToolId; colour: number; label: string;
  onDraw: (l: Layout) => void; onTap: (l: Layout) => void; onEnd: () => void; onCancel: () => void; onTrays: (l: Layout) => void; say: (message: string) => void;
};

/** The sheet as it is drawn, a dot at each corner of the cells that can be drawn on, and below it the trays, a few rows of them at a time: any tool drags them, the tray tools change one with a tap. */
function Board(props: BoardProps) {
  let box!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [size, setSize] = createSignal({ w: 0, h: 0 }, { equals: (a, b) => a.w === b.w && a.h === b.h });
  const [hover, setHover] = createSignal(-1);
  const F = fieldBox({ W: N, H: N });
  const cell = createMemo(() => Math.max(1, Math.floor(Math.min(size().w / F.w, size().h / (F.h + BELOW), MOST_CELL))));

  // ---- the trays ----
  const trays = createMemo(() => viewOfLayout(props.sheet, true).lanes), longest = () => Math.max(0, ...trays().map((l) => l.length));
  const geo = createMemo(() => geometryOf(viewOfLayout(props.sheet, true), TRAY_ROWS)), TOP = F.y + F.h + 0.6; // the middle of the first row
  const [row, setRow] = createSignal(0), first = () => Math.min(row(), most()), most = () => Math.max(0, longest() - TRAY_ROWS);
  const scroll = (by: number) => setRow(Math.max(0, Math.min(most(), first() + by)));
  const [under, setUnder] = createSignal<Spot | null>(null, { equals: (a, b) => a?.lane === b?.lane && a?.i === b?.i });
  const [held, setHeld] = createSignal<{ from: Spot; x: number; y: number; moved: boolean } | null>(null);
  const inCells = (p: { x: number; y: number }) => ({ x: (p.x - canvas.offsetLeft) / cell() + F.x, y: (p.y - canvas.offsetTop) / cell() + F.y });
  const trayAt = (p: { x: number; y: number }): Spot | null => {
    const { x, y } = inCells(p), g = geo(), lane = Math.floor((x - g.laneX(0)) / LANE + 0.5), r = Math.floor((y - TOP) / STEP + 0.5), i = r + first();
    return r >= 0 && r < TRAY_ROWS && trays()[lane]?.[i] ? { lane, i } : null;
  };
  /** Where a tray held there would go. */
  const goal = (at: { x: number; y: number }): Spot => {
    const lane = Math.max(0, Math.min(trays().length - 1, Math.round((at.x - geo().laneX(0)) / LANE)));
    return { lane, i: Math.max(0, Math.min(trays()[lane]!.length, first() + Math.max(0, Math.min(TRAY_ROWS, Math.ceil((at.y - TOP) / STEP))))) };
  };
  const did = (r: Layout | Refused) => { if (typeof r === 'string') props.say(t(`tray.${r}`)); else if (r !== props.sheet) props.onTrays(r); };
  // held above or below what is seen, the rows go on
  createEffect(on(() => !!held()?.moved, (on) => {
    if (!on) return;
    const timer = setInterval(() => { const h = held(); if (h) scroll(h.y < TOP - STEP * 0.6 ? -1 : h.y > TOP + (TRAY_ROWS - 0.4) * STEP ? 1 : 0); }, 170);
    onCleanup(() => clearInterval(timer));
  }));
  function paintTrays(g: CanvasRenderingContext2D, t1: number) {
    const k = geo(), h = held(), up = h?.moved ? h : null, over = under(), at = (lane: number, i: number): [number, number] => [k.laneX(lane) * t1, (TOP + (i - first()) * STEP) * t1];
    const seen = (i: number) => i >= first() && i < first() + TRAY_ROWS;
    // (from behind, so wool lies over the next tray)
    trays().forEach((lane, l) => lane.map((tr, i) => [tr, i] as const).reverse().forEach(([tr, i]) => {
      if (!seen(i)) return;
      const [x, y] = at(l, i);
      g.save(); g.translate(x, y); if (up?.from.lane === l && up.from.i === i) g.globalAlpha = 0.25; drawTray(g, tr, t1, i === 0, 0, true, 0, !!tr.wool && seen(i + 1) && lane[i + 1]?.wool === tr.wool); g.restore();
    }));
    const joined = new Map<string, Spot>();
    props.sheet.lanes.forEach((x, lane) => (readLane(x) ?? []).forEach((tr: { link: string }, i: number) => {
      const o = tr.link ? joined.get(tr.link) : undefined;
      if (tr.link && !o) joined.set(tr.link, { lane, i });
      if (!o || (!seen(i) && !seen(o.i))) return;
      const [ax, ay] = at(o.lane, o.i), [bx, by] = at(lane, i);
      g.save(); g.beginPath(); g.rect(-t1 * 2, (TOP - STEP / 2) * t1, t1 * (N + 4), TRAY_ROWS * STEP * t1); g.clip(); drawCoupling(g, ax + 0.33 * t1, ay, bx - 0.33 * t1, by, t1); g.restore();
    }));
    g.strokeStyle = '#ffb547'; g.fillStyle = '#ffb547'; g.lineWidth = 2;
    if (over && !up && !props.still && seen(over.i)) { const [x, y] = at(over.lane, over.i); g.beginPath(); g.roundRect(x - 0.49 * t1, y - 0.27 * t1, 0.98 * t1, 0.68 * t1, 0.12 * t1); g.stroke(); }
    if (!up) return;
    const to = goal(up), [x, y] = at(to.lane, to.i);
    g.beginPath(); g.roundRect(x - 0.5 * t1, y - (STEP / 2) * t1 - 1, t1, 5, 2.5); g.fill();
    g.save(); g.translate(up.x * t1, (up.y - 0.1) * t1); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; drawTray(g, trays()[up.from.lane]![up.from.i]!, t1 * 1.08, up.from.i === 0, 0, true); g.restore();
  }

  function paint() {
    const t1 = cell(), dpr = Math.min(3, window.devicePixelRatio || 1), W = F.w * t1, H = (F.h + BELOW) * t1, l = props.sheet, over = hover(), light = theme() === 'light';
    if (!size().w) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, -F.x * t1 * dpr, -F.y * t1 * dpr);
    const v = viewOfLayout(l, true);
    drawField(g, v, t1);
    paintTrays(g, t1);
    if (props.still) return;
    g.fillStyle = light ? 'rgba(60, 68, 90, 0.4)' : 'rgba(190, 205, 240, 0.35)';
    for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) if ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].every(([a, b]) => l.rows[b!]?.[a!] === '#')) { g.beginPath(); g.arc(x * t1, y * t1, 1.7, 0, Math.PI * 2); g.fill(); }
    if (over < 0) return;
    g.fillStyle = 'rgba(255, 181, 71, 0.18)'; g.strokeStyle = '#ffb547'; g.lineWidth = 2;
    g.beginPath();
    g.roundRect((over % N) * t1 + 1, Math.floor(over / N) * t1 + 1, t1 - 2, t1 - 2, 4);
    g.fill(); g.stroke();
  }

  const cellAt = (p: { x: number; y: number }) => {
    const t1 = cell(), x = Math.floor((p.x - canvas.offsetLeft) / t1 + F.x), y = Math.floor((p.y - canvas.offsetTop) / t1 + F.y);
    return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1;
  };
  const point = (c: number) => ({ x: c % N, y: Math.floor(c / N) });

  let stroke: Stroke | null = null, last = -1, start = { x: 0, y: 0 };
  function one(c: number, first: boolean, down = false) {
    const d = draw(props.sheet, stroke!, c, first, down);
    stroke = d.stroke;
    if (d.full) props.say(t('err.many', { n: MAX_BOXES }));
    if (d.level !== props.sheet) props.onDraw(d.level);
  }
  /** An extra on what stands there; where nothing can have it, what the tool is for is said. */
  function tapped(c: number, p: Press) {
    const id = props.tool;
    if (!isTap(id)) return;
    const next = tap(props.sheet, id, props.colour, c, p.erase);
    if (next === 'full') props.say(t('fullGiver', { n: MOST_GIVEN }));
    else if (next) props.onTap(next);
    else props.say(t(id === 'tied' ? 'noPair' : id === 'big' && boxAt(props.sheet, c) ? 'noBig' : 'noTarget'));
  }
  onMount(() => {
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(box);
    createEffect(paint);
    const stop = strokes(box, {
      down(p) {
        const c = cellAt(p), tray = trayAt(p);
        if (props.still) return null;
        if (tray) { setUnder(tray); setHeld({ from: tray, ...inCells(p), moved: false }); start = p; return 'draw'; }
        if (c < 0) return null;
        setHover(-1);
        if (isTrayTool(props.tool)) { props.say(t('tray.below')); return null; }
        if (isTap(props.tool)) { tapped(c, p); return null; }
        // (the right button erases; on a cover of the chosen kind it counts down)
        const id = props.tool as Stroke['tool'], down = p.erase && (COVERS as string[]).includes(id) && coverAt(props.sheet, c)?.kind === ({ plate: 'p', crate: 'c', parcel: 'k' } as Record<string, string>)[id];
        stroke = { tool: p.erase && !down ? 'erase' : id, color: props.colour };
        last = c;
        one(c, true, down);
        return 'draw';
      },
      move(p) {
        const h = untrack(held);
        if (h) { setHeld({ from: h.from, ...inCells(p), moved: h.moved || Math.hypot(p.x - start.x, p.y - start.y) > 7 }); return; }
        const c = cellAt(p);
        if (!stroke || c < 0 || c === last) return;
        for (const q of between(point(last), point(c))) one(q.y * N + q.x, false);
        last = c;
      },
      up: () => {
        const h = held();
        if (!h) { stroke = null; props.onEnd(); return; }
        const to = goal(h), id = props.tool;
        setHeld(null); setUnder(null);
        if (h.moved) did(moveTray(props.sheet, h.from, to));
        else if (isTrayTool(id)) did(tapTray(props.sheet, id, h.from));
        else props.say(t('tray.drag'));
      },
      cancel: () => { if (held()) { setHeld(null); return; } stroke = null; props.onCancel(); },
      hover: (p) => { const off = !p || untrack(() => props.still); setHover(off ? -1 : cellAt(p)); setUnder(off ? null : trayAt(p)); },
    });
    const wheel = (e: WheelEvent) => { if (!most() || (e.clientY - canvas.getBoundingClientRect().top) / cell() + F.y < TOP - STEP) return; e.preventDefault(); scroll(Math.sign(e.deltaY)); };
    box.addEventListener('wheel', wheel, { passive: false });
    onCleanup(() => { stop(); box.removeEventListener('wheel', wheel); ro?.disconnect(); });
  });
  /** Beside the lanes, in px: the rows seen, and the way to the others. */
  const beside = () => ({ left: `${(size().w - F.w * cell()) / 2 + (geo().laneX(trays().length - 1) + 0.62 - F.x) * cell()}px`, top: `${(size().h - (F.h + BELOW) * cell()) / 2 + (TOP - STEP / 2 - F.y) * cell()}px`, height: `${TRAY_ROWS * STEP * cell()}px` });
  return (
    <>
      <div class="marbles-edit" ref={box} data-still={props.still ? '' : undefined} data-tray={held()?.moved ? 'held' : under() ? 'over' : undefined}><canvas ref={canvas} role="img" aria-label={props.label} /></div>
      <Show when={most() > 0}>
        <div class="marbles-edit-rows" style={beside()}>
          <Button shape="round" icon="chevron-up" label={t('trayRowsUp')} disabled={first() === 0} onClick={() => scroll(1 - TRAY_ROWS)} />
          <span>{first() + 1}–{first() + TRAY_ROWS}<small> / {longest()}</small></span>
          <Button shape="round" icon="chevron-down" label={t('trayRowsDown')} disabled={first() === most()} onClick={() => scroll(TRAY_ROWS - 1)} />
        </div>
      </Show>
    </>
  );
}

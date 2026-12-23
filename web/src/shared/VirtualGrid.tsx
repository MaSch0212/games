// A grid of level tiles that draws only the rows near the screen (Crates has over 700 levels: all of them at once made
// older phones lag). The page itself scrolls: the grid keeps the full height of all its rows, and the tiles of the
// rows in sight (and a few around them) sit at their place in it. Columns and row height come from the grid's own CSS
// (`class`), measured on the first PROBE tiles drawn (drawing all of them first made opening a list of 2000 levels lag);
// when it cannot be measured (no layout, as in tests, or a hidden list) it draws every tile.
import { createEffect, createMemo, createSignal, For, type JSX, on, onCleanup, onMount } from 'solid-js';

const OVERSCAN = 4; // rows drawn above and below the screen
const PROBE = 48; // tiles drawn to measure the grid on: a few rows at any width

/** Where a tile is on the screen, whether it is drawn or not (`row`: its height and the gap below it); null while the grid is not measured. */
export type GridPlace = (index: number) => { top: number; height: number; row: number } | null;

/** `place` gets a function that tells where the tile of an item is. */
export function VirtualGrid<T>(props: { items: T[]; class: string; id?: string; place?: (f: GridPlace) => void; children: (item: T) => JSX.Element }) {
  let box!: HTMLDivElement, grid!: HTMLDivElement;
  const [cols, setCols] = createSignal(0); // 0: not measured yet
  const [probe, setProbe] = createSignal(true); // not measured yet: the first PROBE tiles only (false: could not, all)
  const [rowH, setRowH] = createSignal(0); // a row and the gap below it
  const [gap, setGap] = createSignal(0);
  const [range, setRange] = createSignal<[number, number]>([0, Infinity]); // rows drawn, from and to (exclusive)
  // the tiles' entrance plays when the list first shows; rows drawn later while scrolling just appear
  const [settled, setSettled] = createSignal(false);

  const rows = () => (cols() ? Math.ceil(props.items.length / cols()) : 0);
  const shown = createMemo(() => {
    const c = cols();
    if (!c) return probe() ? props.items.slice(0, PROBE) : props.items;
    const [a, b] = range();
    return props.items.slice(a * c, Math.min(rows(), b) * c);
  });

  /** The columns and the row height the CSS gives, from the grid as drawn. */
  function measure() {
    const cs = getComputedStyle(grid), first = grid.firstElementChild as HTMLElement | null;
    const n = cs.gridTemplateColumns.split(' ').filter((x) => x && x !== 'none').length;
    if (!n || !first || !first.offsetHeight) return false;
    const g = parseFloat(cs.rowGap) || 0;
    setGap(g); setRowH(first.offsetHeight + g); setCols(n);
    return true;
  }
  /** The rows in sight, from where the grid is on the screen. */
  function update() {
    if (!cols() && !measure()) return;
    const top = box.getBoundingClientRect().top, h = rowH();
    const a = Math.max(0, Math.floor(-top / h) - OVERSCAN), b = Math.ceil((window.innerHeight - top) / h) + OVERSCAN;
    const [a0, b0] = range();
    if (a !== a0 || b !== b0) setRange([a, Math.max(a, b)]);
  }
  /** The window's or the grid's size changed: the columns and the rows' height may have too. Measured at once on the tiles
   *  drawn: starting over with the first ones would make the page short for a moment, and it would lose its place. */
  function remeasure() { measure(); update(); }

  onMount(() => {
    props.place?.((i) => (cols() && i >= 0 && i < props.items.length ? { top: box.getBoundingClientRect().top + Math.floor(i / cols()) * rowH(), height: rowH() - gap(), row: rowH() } : null));
    // the probe tiles are on the page now: measure them, or draw all where there is no layout
    if (measure()) update(); else setProbe(false);
    let frame = 0;
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    let width = box.clientWidth;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (box.clientWidth !== width) { width = box.clientWidth; remeasure(); } else update();
    });
    ro?.observe(box);
    addEventListener('scroll', onScroll, { passive: true });
    const onResize = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(remeasure); };
    addEventListener('resize', onResize);
    // other items (the levels loaded, a filter picked): the rows in sight again
    createEffect(on(() => props.items.length, () => requestAnimationFrame(update)));
    const calm = setTimeout(() => setSettled(true), 800);
    onCleanup(() => { clearTimeout(calm); cancelAnimationFrame(frame); ro?.disconnect(); removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); });
  });

  return (
    <div ref={box} style={cols() ? { position: 'relative', height: `${Math.max(0, rows() * rowH() - gap())}px` } : undefined}>
      <div ref={grid} id={props.id} class={props.class} classList={{ settled: settled() }}
        style={cols() ? { position: 'absolute', left: 0, right: 0, top: `${range()[0] * rowH()}px` } : undefined}>
        <For each={shown()}>{(item) => props.children(item)}</For>
      </div>
    </div>
  );
}

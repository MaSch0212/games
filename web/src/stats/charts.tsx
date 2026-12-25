// Small charts for the statistics (the admins' page and the player's own in the settings), drawn with HTML and CSS:
// stacked columns over time, horizontal bars with their values, a shaded table and a legend. The games keep one
// colour each everywhere (--series-<game> in charts.css); every chart has its numbers as a table too.
import { createSignal, For, type JSX, Show } from 'solid-js';
import { Icon } from '../shared/Icon';
import './charts.css';

export type Part = { key: string; value: number };
/** `tick`: under the axis, when it is not the label. */
export type Column = { label: string; tick?: string; parts: Part[] };

const sum = (parts: Part[]) => parts.reduce((s, p) => s + p.value, 0);

/** Keys of the series in the order they stack (the first at the bottom), with their names. */
export function Legend(props: { keys: string[]; name: (key: string) => string }) {
  return (
    <ul class="st-legend">
      <For each={props.keys}>{(k) => <li><span class="st-swatch" data-series={k} aria-hidden="true" />{props.name(k)}</li>}</For>
    </ul>
  );
}

/**
 * Stacked columns, one per item (a day, a week, a level), with a tooltip on hover, in the chart beside the column (over it lie a title and buttons); a tap shows it until the next tap there. ticks: which labels to
 * show under the axis (every nth); the rest are in the tooltip and the table.
 */
export function Columns(props: {
  items: Column[]; format: (n: number) => string; name: (key: string) => string; ticks?: number; height?: number; label: string;
}) {
  const [hover, setHover] = createSignal<number | null>(null);
  const top = () => Math.max(1, ...props.items.map((c) => sum(c.parts)));
  const every = () => props.ticks ?? Math.max(1, Math.ceil(props.items.length / 6));
  // a mouse shows what it is over; a finger's tap stays when the finger is gone
  const mouse = (e: PointerEvent) => e.pointerType === 'mouse';
  const shown = () => (hover() == null ? null : props.items[hover()!]);
  let plot!: HTMLDivElement;
  /** The tooltip's place: right of its column, or left of it in the chart's right half. */
  const beside = (i: number): JSX.CSSProperties => {
    const col = plot.querySelectorAll<HTMLElement>('.st-col')[i], wide = plot.offsetWidth || 1;
    const from = col.offsetLeft, to = from + col.offsetWidth, at = (px: number) => `calc(${(px / wide) * 100}% + 6px)`;
    return from + to > wide ? { right: at(wide - from) } : { left: at(to) };
  };
  return (
    // many columns (a campaign of hundreds of levels) touch, so they never push the page wider
    <figure class="st-columns" style={{ '--h': `${props.height ?? 160}px`, '--gap': `${props.items.length > 150 ? 0 : props.items.length > 60 ? 1 : 2}px` }} aria-label={props.label}
      onPointerLeave={(e) => { if (mouse(e)) setHover(null); }}>
      <div class="st-plot" ref={plot} role="img" aria-label={props.label}>
        <span class="st-max" aria-hidden="true">{props.format(top())}</span>
        <For each={props.items}>
          {(c, i) => (
            <div class="st-col" classList={{ on: hover() === i() }} onPointerEnter={(e) => { if (mouse(e)) setHover(i()); }} onPointerDown={(e) => setHover(mouse(e) || hover() !== i() ? i() : null)}>
              <div class="st-stack" style={{ height: `${(sum(c.parts) / top()) * 100}%` }}>
                <For each={c.parts.filter((p) => p.value > 0)}>
                  {(p) => <span data-series={p.key} style={{ 'flex-grow': p.value }} />}
                </For>
              </div>
            </div>
          )}
        </For>
      </div>
      <div class="st-ticks" aria-hidden="true">
        <For each={props.items}>{(c, i) => <span>{i() % every() === 0 ? c.tick ?? c.label : ''}</span>}</For>
      </div>
      <Show when={shown()}>
        {(c) => (
          <div class="st-tip" role="status" style={beside(hover()!)}>
            <b>{c().label}</b>
            <Show when={c().parts.length > 1}>
              <For each={c().parts}>
                {(p) => <span><span class="st-swatch" data-series={p.key} aria-hidden="true" />{props.name(p.key)} <b>{props.format(p.value)}</b></span>}
              </For>
            </Show>
            <span class="st-total">{props.format(sum(c().parts))}</span>
          </div>
        )}
      </Show>
    </figure>
  );
}

export type Bar = {
  key?: string; label: string; value: number; note?: string; icon?: string;
  /** the row is a button then; `sfx`: what it sounds like when it opens something */
  onClick?: () => void; sfx?: string;
};

/** Horizontal bars, each with its name and value written next to it. */
export function Bars(props: { rows: Bar[]; format: (n: number) => string; max?: number }) {
  const top = () => props.max ?? Math.max(1, ...props.rows.map((r) => r.value));
  const Cells = (p: { row: Bar }) => (
    <>
      <span class="st-bar-label">
        <Show when={p.row.icon}>{(i) => <span class="st-bar-icon" data-series={p.row.key}><Icon name={i()} class="ui-i" /></span>}</Show>
        {p.row.label}
      </span>
      <span class="st-bar-track">
        <span class="st-bar" data-series={p.row.key ?? 'one'} style={{ width: `${Math.max(p.row.value > 0 ? 1 : 0, (p.row.value / top()) * 100)}%` }} />
      </span>
      <span class="st-bar-value">{props.format(p.row.value)}<Show when={p.row.note}> <small>{p.row.note}</small></Show></span>
    </>
  );
  return (
    <ul class="st-bars">
      <For each={props.rows}>
        {(r) => (
          <li>
            <Show when={r.onClick} fallback={<Cells row={r} />}>
              <button type="button" class="st-bar-tap" aria-label={`${r.label}: ${props.format(r.value)}`} data-sfx={r.sfx} onClick={() => r.onClick!()}>
                <Cells row={r} />
                <Icon name="chevron-right" class="ui-i st-bar-more" />
              </button>
            </Show>
          </li>
        )}
      </For>
    </ul>
  );
}

/** The numbers of a chart, folded away below it. */
export function Table(props: { summary: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details class="st-table">
      <summary data-sfx="toggle">{props.summary}</summary>
      <div class="st-scroll">
        <table>
          <thead><tr><For each={props.head}>{(h) => <th scope="col">{h}</th>}</For></tr></thead>
          <tbody>
            <For each={props.rows}>{(r) => <tr><For each={r}>{(v, i) => (i() === 0 ? <th scope="row">{v}</th> : <td>{v}</td>)}</For></tr>}</For>
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** A big number with what it is, and a line below it. */
export function Tile(props: { label: string; value: JSX.Element; note?: JSX.Element }) {
  return (
    <div class="st-tile">
      <span class="st-tile-label">{props.label}</span>
      <span class="st-tile-value">{props.value}</span>
      <Show when={props.note}><span class="st-tile-note">{props.note}</span></Show>
    </div>
  );
}

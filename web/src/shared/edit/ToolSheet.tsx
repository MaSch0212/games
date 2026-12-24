// All tools of an editor in their groups: in a sheet on a phone, always there in a panel on larger screens. And the row
// of those at hand on a phone. The one in use is gold.
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { playLayout, type Layout } from '../layout';
import { placeBubble } from '../play/ToolBubble';
import { stepTo } from '../ui/Choice';
import { EditDrawer } from './EditDrawer';
import { t } from './strings';
import { rowWith, shownOf } from './tool-row';
import '../ui/base.css';
import './tool-sheet.css';

export type EditTool = {
  id: string; name: string;
  /** its name away from its group ("Line clue, together"): in a phone's row and said when it is picked there; missing: `name` */
  full?: string;
  /** a line that says what it does: where the names are not below the pictures, a card beside the tile under the mouse shows both */
  about?: string;
  /** the address of a picture, or the picture itself; asked for anew when a signal it reads changes (the theme, the chosen colour) */
  picture: () => string | JSX.Element;
};
export type ToolGroup = {
  id: string; name: string; tools: EditTool[];
  /** a choice of its own beside the tool (Bubbles' colours); on a tablet it stands beside all the others */
  own?: { value: string; onPick: (id: string) => void };
  /** how many beside each other, so groups can stand side by side; missing: all the width */
  columns?: Partial<Record<Layout, number>>;
};

function Picture(props: { of: EditTool }) {
  const made = createMemo(() => props.of.picture()); // follows the theme and the chosen colour
  const src = () => { const p = made(); return typeof p === 'string' ? p : undefined; };
  return <Show when={src()} fallback={made()}>{(address) => <img src={address()} alt="" draggable={false} />}</Show>;
}

/** The tile whose card is asked for (null: none any more). */
type OnAbout = (of: { tool: EditTool; tile: HTMLElement } | null) => void;

function Tile(props: { tool: EditTool; on: boolean; named?: boolean; stop: boolean; onAbout?: OnAbout; onPick: () => void }) {
  const about = () => (props.tool.about ? props.onAbout : undefined);
  return (
    <button type="button" role="radio" class="ui-edit-tile" classList={{ 'ui-edit-tile-named': props.named }} aria-checked={props.on ? 'true' : 'false'} aria-label={props.named ? undefined : props.tool.full ?? props.tool.name}
      title={about() ? undefined : props.named ? props.tool.full : props.tool.full ?? props.tool.name} aria-description={props.tool.about}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') about()?.({ tool: props.tool, tile: e.currentTarget }); }} onPointerLeave={() => about()?.(null)}
      tabIndex={props.stop ? 0 : -1} data-tool={props.tool.id} onClick={() => props.onPick()}>
      <span class="ui-edit-pic" aria-hidden="true"><Picture of={props.tool} /></span>
      <Show when={props.named}><span class="ui-edit-tile-name">{props.tool.name}</span></Show>
    </button>
  );
}

/** Tiles of which one is in use. One stop for the Tab key; arrow keys go from one to the next, Enter picks. */
function Tiles(props: { label: string; tools: EditTool[]; value: string; named?: boolean | 'fill'; columns?: number; class?: string; onAbout?: OnAbout; onPick: (id: string) => void }) {
  let box!: HTMLDivElement;
  const stop = () => (props.tools.some((x) => x.id === props.value) ? props.value : props.tools[0]?.id);
  const key = (e: KeyboardEvent) => {
    const all = [...box.children] as HTMLElement[], to = stepTo(e.key, all.indexOf(e.target as HTMLElement), all.length);
    if (to === null) return;
    e.preventDefault();
    all[to].focus();
    const tool = props.tools[to];
    if (tool.about) props.onAbout?.({ tool, tile: all[to] });
  };
  return (
    <div class={`ui-edit-tiles ${props.class ?? ''}`.trim()} classList={{ 'ui-edit-tiles-named': !!props.named, 'ui-edit-tiles-fill': props.named === 'fill' }} style={{ '--cols': props.columns }} role="radiogroup" aria-label={props.label} ref={box} onKeyDown={key} onFocusOut={() => props.onAbout?.(null)}>
      <For each={props.tools}>{(x) => <Tile tool={x} on={x.id === props.value} named={!!props.named} stop={x.id === stop()} onAbout={props.onAbout} onPick={() => props.onPick(x.id)} />}</For>
    </div>
  );
}

type Tools = {
  groups: ToolGroup[];
  /** the tool in use */
  tool: string; onTool: (id: string) => void;
  /** the names below the pictures; without them a name is a tooltip and is said when it is picked. fill: many tools (Crates), as many beside each other as there is room for */
  named?: boolean | 'fill';
};

/** What the tile under the mouse is, at its height beside the panel, so it covers no other tile. */
function About(props: { tool: EditTool; tile: HTMLElement }) {
  let box!: HTMLDivElement;
  const [at, setAt] = createSignal<{ left: number; top: number }>();
  createEffect(() => {
    const tile = props.tile.getBoundingClientRect(), panel = props.tile.closest('.ui-edit-groups')!.getBoundingClientRect();
    setAt(placeBubble({ left: panel.left, width: panel.width, top: tile.top, height: tile.height }, { width: box.offsetWidth, height: box.offsetHeight }, { width: innerWidth, height: innerHeight }, true));
  });
  return (
    <div class="ui-edit-about" role="tooltip" ref={box} style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px` }}>
      <strong>{props.tool.full ?? props.tool.name}</strong> {props.tool.about}
    </div>
  );
}

const ABOUT_AFTER = 250; // ms: a mouse on its way across asks for nothing; once a card is open, the next comes at once

/** Every group with its name. */
export function ToolGroups(props: Tools) {
  const [about, setAbout] = createSignal<Parameters<OnAbout>[0]>(null);
  let timer: ReturnType<typeof setTimeout> | undefined, closed = 0;
  onCleanup(() => clearTimeout(timer));
  createEffect(on(() => !!props.named, () => { clearTimeout(timer); setAbout(null); }, { defer: true }));
  const ask: OnAbout = (of) => {
    clearTimeout(timer);
    if (!of) { if (about()) closed = performance.now(); setAbout(null); return; }
    if (performance.now() - closed < ABOUT_AFTER && closed) setAbout(of);
    else timer = setTimeout(() => setAbout(of), ABOUT_AFTER);
  };
  return (
    <div class="ui-edit-groups">
      <For each={props.groups}>{(g) => {
        const columns = () => (props.named === 'fill' ? undefined : g.columns?.[playLayout()]);
        return (
          <section class="ui-edit-group" classList={{ 'ui-edit-group-wide': !columns(), 'ui-edit-group-own': !!g.own }}>
            <h3>{g.name}</h3>
            <Tiles label={g.name} tools={g.tools} value={g.own?.value ?? props.tool} named={g.own ? false : props.named} columns={columns()} onAbout={props.named ? undefined : ask} onPick={(id) => (g.own ? g.own.onPick(id) : props.onTool(id))} />
          </section>
        );
      }}</For>
      <Show when={about()}>{(of) => <About tool={of().tool} tile={of().tile} />}</Show>
    </div>
  );
}

/** All of them over a phone's board: a tap picks one and closes it. Groups with a choice of their own are in the row, not here. */
export const ToolSheet = (props: Tools & { title: string; opener?: HTMLElement; onClose: () => void }) => (
  <EditDrawer title={props.title} opener={props.opener} onClose={props.onClose}>
    <div class="ui-edit-scroll" ref={(el) => onMount(() => el.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView?.({ block: 'nearest' }))}>
      <ToolGroups {...props} groups={props.groups.filter((g) => !g.own)} onTool={(id) => { props.onClose(); props.onTool(id); }} />
    </div>
  </EditDrawer>
);

const MOST = 6, SAID = 1500; // tools at hand; ms a name is shown

/**
 * A phone's row (a column on its side): the button for all of them, and the tools used last. With a group that has a
 * choice of its own (`own`: the colours) the row is that group, and the button shows the tool in use.
 */
export function ToolRow(props: Tools & { title: string; kind?: string; first: string[] }) {
  let button!: HTMLButtonElement, box!: HTMLDivElement;
  const [open, setOpen] = createSignal(false);
  const all = createMemo(() => props.groups.filter((g) => !g.own).flatMap((g) => g.tools));
  const fixed = () => props.groups.find((g) => g.own);
  const known = () => all().some((x) => x.id === props.tool);
  const [row, setRow] = createSignal(props.first.slice(0, MOST));
  createEffect(on(() => props.tool, (id) => { if (known()) setRow((r) => rowWith(r, id, MOST)); }));

  // as many as there is room for: nothing scrolls and nothing is cut off
  const [room, setRoom] = createSignal(MOST);
  const measure = () => {
    const side = playLayout() === 'phone-side', space = side ? box.clientHeight : box.clientWidth;
    if (space) setRoom(Math.max(1, Math.min(MOST, Math.floor((space - (side ? 46 : 60)) / (side ? 53 : 51)))));
  };
  onMount(() => {
    measure();
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    onCleanup(() => ro.disconnect());
  });
  const shown = () => shownOf(row(), props.tool, room()).map((id) => all().find((x) => x.id === id)).filter((x) => !!x);

  // a touch screen has no tooltips: the name of what was picked, for a moment
  const [said, setSaid] = createSignal('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const say = (from: EditTool[], id: string) => {
    clearTimeout(timer);
    const tool = from.find((x) => x.id === id);
    setSaid(tool?.full ?? tool?.name ?? '');
    timer = setTimeout(() => setSaid(''), SAID);
  };
  const pick = (id: string) => { props.onTool(id); say(all(), id); };
  const inUse = () => all().find((x) => x.id === props.tool);
  return (
    <div class="ui-edit-row" ref={box}>
      <button ref={button} type="button" class="ui-btn ui-raised ui-edit-all" aria-label={fixed() && inUse() ? t('kindOf', { name: props.kind ?? props.title, tool: inUse()!.full ?? inUse()!.name }) : props.title} aria-haspopup="dialog" aria-expanded={open()}
        data-sfx="open" onClick={() => setOpen(true)}>
        <Show when={fixed() && inUse()} fallback={<Icon name="layout-grid" class="ui-i" />}>{(x) => <span class="ui-edit-pic" aria-hidden="true"><Picture of={x()} /></span>}</Show>
        <Icon name="chevron-up" class="ui-i ui-edit-all-more" />
      </button>
      <Show when={fixed()} fallback={<Tiles label={t('recent')} tools={shown()} value={props.tool} onPick={pick} />}>
        {(g) => <Tiles label={g().name} tools={g().tools} value={g().own!.value} onPick={(id) => { g().own!.onPick(id); say(g().tools, id); }} />}
      </Show>
      <span class="ui-edit-said" role="status"><Show when={said()}><span>{said()}</span></Show></span>
      <Show when={open()}><ToolSheet {...props} opener={button} onTool={pick} onClose={() => setOpen(false)} /></Show>
    </div>
  );
}

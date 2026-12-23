// A level editor in the frame, without a game: /dev/ui?edit. It can be drawn on. More: ?named (names below the tools, a choice of colours as in
// Bubbles, a setting), ?left, ?state=busy|bad|none|shared, ?new (no name yet, nothing drawn), ?hint, ?gone (a level that is not there),
// ?open=share|leave|failed|how|solution|message.
import { useSearchParams } from '@solidjs/router';
import { createSignal, For, onCleanup, Show } from 'solid-js';
import { useEditor, type EditStore } from '../edit/editor';
import { EditDrawer } from '../edit/EditDrawer';
import { EditFrame } from '../edit/EditFrame';
import type { EditAction } from '../edit/EditMenu';
import { EditRoute } from '../edit/EditRoute';
import { GenerateDialog, type GenerateOptions } from '../edit/GenerateDialog';
import { Hint } from '../edit/Hint';
import type { HowCard } from '../edit/HowTo';
import { LeaveDialog } from '../edit/LeaveDialog';
import type { EditResult } from '../edit/Problems';
import { ShareDialog } from '../edit/ShareDialog';
import type { Solution } from '../edit/SolutionPlayer';
import { strokes, type Press } from '../edit/strokes';
import { ToolGroups, type EditTool, type ToolGroup } from '../edit/ToolSheet';
import { Button } from '../ui/Button';
import { usePageClass } from '../page';
import { setLeftHanded } from '../prefs';
import { Toggle } from '../ui/Toggle';
import './edit-example.css';

const COLS = 10, ROWS = 12, EMPTY = '.';
const swatch = (n: number) => `hsl(${(n * 47) % 360} 60% 55%)`;
const tool = (n: number, name: string): EditTool => ({ id: String.fromCharCode(97 + n), name, picture: () => <i class="ui-example-swatch" style={{ background: swatch(n) }} /> });
const range = (from: number, to: number, name: string) => Array.from({ length: to - from }, (_, i) => tool(from + i, `${name} ${i + 1}`));
const PLAIN: ToolGroup[] = [
  { id: 'basics', name: 'Basics', tools: range(0, 5, 'Basic'), columns: { tablet: 3, 'tablet-side': 3, desktop: 3 } },
  { id: 'floors', name: 'Floors', tools: range(5, 11, 'Floor'), columns: { tablet: 3, 'tablet-side': 3, desktop: 3 } },
  { id: 'doors', name: 'Plates and doors', tools: range(11, 26, 'Door'), columns: { tablet: 8 } },
];

/** On the page of the parts. */
export function EditParts() {
  const [open, setOpen] = createSignal(false), [picked, setPicked] = createSignal('a');
  return (
    <div class="ui-page-row">
      <Button href="/dev/ui?edit=1">An editor</Button><Button href="/dev/ui?edit=1&named=1">With named tools and colours</Button><Button href="/dev/ui?edit=1&state=bad">Something is missing</Button>
      <Button href="/dev/ui?edit=1&state=shared">Shared</Button><Button href="/dev/ui?edit=1&open=solution">Its solution</Button>
      <Button popup="dialog" expanded={open()} sfx="open" onClick={() => setOpen(true)}>EditDrawer</Button>
      <Show when={open()}><EditDrawer title="All tiles" onClose={() => setOpen(false)}><ToolGroups groups={PLAIN} tool={picked()} onTool={setPicked} /></EditDrawer></Show>
    </div>
  );
}

export function EditExample() {
  const [q] = useSearchParams<{ gone?: string; new?: string }>();
  return <Show when={q.gone === undefined} fallback={<EditRoute back={{ href: '/dev/ui', label: 'Workshop' }} has={() => false}>{() => null}</EditRoute>}><Example id={q.new === undefined ? 'one' : undefined} /></Show>;
}

function Example(props: { id?: string }) {
  usePageClass('editor', 'Editor');
  const [q] = useSearchParams<{ named?: string; left?: string; state?: string; hint?: string; open?: string }>();
  if (q.left !== undefined) setLeftHanded(q.left !== '0');
  const blank = () => Array.from({ length: ROWS }, () => EMPTY.repeat(COLS));
  const first = blank().map((r, y) => (y > 2 && y < 9 ? '.aaaaaaaa.' : r));
  const store: EditStore<string[]> = {
    find: (id) => (id === 'one' ? { name: 'The cold cellar', level: first, shared: q.state === 'shared' } : null), create: () => 'one', update: () => {}, copy: () => 'one',
    publish: () => new Promise((done) => setTimeout(() => done('offline'), 1200)),
  };
  const own = useEditor<string[]>({ path: '/dev/ui', id: props.id, made: () => {}, store, blank });
  // there is nothing to play and no other level here
  const editor = { ...own, play: () => {}, copy: () => {} };

  const [picked, setPicked] = createSignal('a'), [colour, setColour] = createSignal('c0'), [power, setPower] = createSignal(true);
  const groups = (): ToolGroup[] => (q.named === undefined ? PLAIN : [
    { id: 'colours', name: 'Colour', tools: Array.from({ length: 6 }, (_, i) => ({ ...tool(i + 3, `Colour ${i + 1}`), id: `c${i}` })), own: { value: colour(), onPick: setColour }, columns: { tablet: 2, 'tablet-side': 6, desktop: 6 } },
    { id: 'coloured', name: 'In the colour you chose', tools: range(0, 7, 'Bubble'), columns: { tablet: 7 } },
  ]);
  const board = (el: HTMLElement) => {
    const paint = (p: Press) => {
      const x = Math.floor((p.x / el.clientWidth) * COLS), y = Math.floor((p.y / el.clientHeight) * ROWS);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
      const by = p.erase ? EMPTY : picked();
      own.history.draw(own.level().map((r, i) => (i === y ? r.slice(0, x) + by + r.slice(x + 1) : r)));
    };
    onCleanup(strokes(el, { down: (p) => { if (own.shared() || at() !== null) return null; paint(p); return 'draw'; }, move: paint, up: own.history.end, cancel: own.history.cancel }));
  };

  const result = (): EditResult => q.state === 'busy' ? { state: 'busy' } : q.state === 'none' ? { state: 'bad', text: 'No solution', problems: ['The crates can not all reach a goal.'] }
    : q.state === 'bad' ? { state: 'bad', problems: ['The level needs a player.', 'There are 3 crates, but only 2 goals.'] } : { state: 'ok', text: 'Solvable in 13 moves', short: '13 moves', tier: 2, tierName: 'Medium' };
  const [at, setAt] = createSignal<number | null>(q.open === 'solution' ? 5 : null), [message, setMessage] = createSignal(q.open === 'message' ? 'Draw at least 7 cells first.' : null);
  const player = (): Solution | null => { const now = at(); return now === null ? null : { moves: 13, at: now, onAt: setAt, detail: `${Math.floor(now / 2)} pushes`, onClose: () => setAt(null) }; };
  const [generating, setGenerating] = createSignal(q.open === 'failed'), [options, setOptions] = createSignal<GenerateOptions>({ mode: 'mix', off: [], pick: [], size: [0, 2], range: [1, 3] });
  const more: EditAction[] = [{ icon: 'shuffle', name: 'Shuffle shots', onClick: () => {} }];
  const cards: HowCard[] = [{ scene: () => <i class="ui-example-swatch" style={{ background: swatch(1) }} />, text: 'Drag over the board to draw several cells at once.' }, { scene: () => <i class="ui-example-swatch" style={{ background: swatch(4) }} />, text: 'Two fingers zoom and move the board.' }];
  const [dialog, setDialog] = createSignal(q.open);
  const picture = () => <i class="ui-example-swatch" style={{ background: swatch(2) }} />;
  return (
    <EditFrame game="crates" back={{ href: '/dev/ui', label: 'Workshop' }} editor={editor} result={result()} groups={groups()} tool={picked()} onTool={setPicked} eraser={EMPTY} named={q.named !== undefined}
      toolsTitle={q.named === undefined ? 'All tiles' : 'All bubbles'} kind="Kind of bubble" first={['a', 'b', 'f', 'g', 'l', 'm']} play={q.state === 'bad' ? 'no' : q.state === 'none' ? 'try' : 'yes'}
      share={{ ready: q.state === undefined, picture, authorKey: 'games.dev.author' }} onGenerate={() => setGenerating(true)} solution={{ ready: true, onOpen: () => setAt(0) }} player={player()}
      onClear={() => own.history.commit(blank())} clearable={own.level().join('') !== blank().join('')} more={q.named === undefined ? undefined : more}
      extra={q.named === undefined ? undefined : <div class="ui-example-extra"><span>Power meter</span><Toggle label="Power meter" on={power()} onChange={setPower} /></div>}
      how={{ key: 'games.dev.how', cards, auto: q.open === 'how' }} message={message()} onMessage={() => setMessage(null)} over={q.hint === undefined ? undefined : <Hint id="games.dev.hint">Tap a dot to put the clue there. Tap it again to turn it.</Hint>}>
      <div class="ui-example-room"><div class="ui-example-grid" style={{ '--cols': COLS }} ref={board}><For each={own.level().join('').split('')}>{(c) => <i style={{ background: c === EMPTY ? undefined : swatch(c.charCodeAt(0) - 97) }} />}</For></div></div>
      <Show when={generating()}>
        <GenerateDialog of={{ tiers: ['Easy', 'Medium', 'Hard', 'Expert', 'Master'], sizes: ['Small', 'Medium', 'Large', 'Extra large'], features: { title: 'Features', items: range(5, 17, 'Thing').map(({ id, name }) => ({ id, name })) }, pictures: () => ({}) }}
          value={options()} onValue={setOptions} onDone={() => {}} onClose={() => setGenerating(false)}
          make={() => { let timer: ReturnType<typeof setTimeout>; return { promise: new Promise<string[] | null>((done) => { timer = setTimeout(() => done(null), 2500); }), cancel: () => clearTimeout(timer) }; }} />
      </Show>
      <Show when={dialog() === 'share'}><ShareDialog name={own.name()} onName={own.rename} picture={picture} authorKey="games.dev.author" onShare={own.share} address={own.keepAddress} onClose={() => setDialog(undefined)} /></Show>
      <Show when={dialog() === 'leave'}><LeaveDialog name={own.name()} onAnswer={() => setDialog(undefined)} /></Show>
    </EditFrame>
  );
}

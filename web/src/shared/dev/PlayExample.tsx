// A play area in the frame, without a game: /dev/ui?play. More: ?pad (arrow buttons), ?name=…, ?tools=3, ?left, ?won=1..3 (&tip), ?lost, ?points (a star meter), ?under (the board
// under everything, with a clock that pauses), ?load=wait|failed|gone (PlayLoad).
import { useSearchParams } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { usePageClass } from '../page';
import { setLeftHanded } from '../prefs';
import type { Result } from '../play/Others';
import { useOthers } from '../play/Others';
import { PlayFrame, RestartTool, Tool, Value } from '../play/PlayFrame';
import { Gone, PlayLoad } from '../play/PlayLoad';
import type { PlayMenu } from '../play/PlayMenu';
import { OverLevel, type LevelPage } from '../play/OverLevel';
import { ArrowPad } from '../play/ArrowPad';
import { StarMeter } from '../play/StarMeter';
import { ToolBubble } from '../play/ToolBubble';
import { LostCard } from '../play/LostCard';
import { WinDialog } from '../play/WinDialog';
import { Stars } from '../ui/Signs';
import './play-example.css';

const NAMES = ['Robin', 'Mika', 'Lou', 'Pim', 'Sascha', 'Kim', 'Toni', 'Alex', 'Chris', 'Noa'];
const entries: Result[] = NAMES.map((username, i) => ({ rank: i + 1, username, moves: 64 + i * 3, stars: i < 3 ? 3 : i < 7 ? 2 : 1, me: i === 3, flawless: i < 2, optimal: i === 0 }));
type Menu = Parameters<typeof PlayMenu>[0];

export function PlayExample() {
  usePageClass('game', 'Play area');
  const [q] = useSearchParams<{ pad?: string; name?: string; tools?: string; left?: string; moves?: string; won?: string; tip?: string; run?: string; lost?: string; under?: string; load?: string; points?: string }>();
  if (q.left !== undefined) setLeftHanded(q.left !== '0');
  const [open, setOpen] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null), [note, setNote] = createSignal(false), [tip, setTip] = createSignal<HTMLElement>();
  const others = { ...useOthers(() => null, { result: (r) => `${r.moves} moves`, badges: ['Flawless', 'Optimal'] }), results: () => ({ par: 64, solved: 23, me: entries[3], entries }) };
  const menu: Pick<Menu, 'goals' | 'best' | 'others' | 'restart' | 'help' | 'edit' | 'resume' | 'onApp'> = {
    goals: [{ icon: <Stars n={3} size={18} />, text: 'up to 66 moves' }], best: { stars: <Stars n={2} size={15} />, text: '71 moves' }, others,
    restart: { onRestart: () => {}, sure: () => true }, help: () => {}, edit: () => {}, resume: 'Keep playing', onApp: setOver,
  };
  const load = async (): Promise<null> => { if (q.load === 'wait') return new Promise(() => {}); throw q.load === 'gone' ? new Gone() : new Error('offline'); };
  if (q.load) return <PlayLoad of={q.load} load={load} back={{ href: '/dev/ui', label: 'Workshop' }} level={{ kind: 'Level', name: '60' }} others={{ href: '/dev/ui', label: 'Workshop' }} game="crates">{() => null}</PlayLoad>;
  return (
    <PlayFrame back={{ href: '/dev/ui', label: 'Levels' }} level={{ kind: q.name ? undefined : 'Level', name: q.name ?? '60', tier: 4, tierName: 'Expert' }} menu={menu} menuOpen={open()} onMenu={setOpen} under={q.under !== undefined} paused={q.under !== undefined && open()}
      values={<Show when={q.under === undefined} fallback={<><Value value="1" usual="19" /><Value value="0:42" usual="59:59" sub="/ 1:05" label="Time" onClick={() => setOpen(true)} /></>}><Value name="Moves" value={q.moves ?? '3'} usual="999" /></Show>}
      bar={<Tool icon="rotate-ccw" name="Restart" keys="R" />}
      again={<RestartTool name="Restart" restart={menu.restart!} />}
      tools={<><Show when={q.tools === '3'}><Tool icon="magnet" place="float" name="Pull" count={2} keys="P" /></Show><Tool icon="lightbulb" name="Tip" count={1} keys="T" ref={setTip} pressed={note()} ring={note() ? 'gold' : undefined} onClick={() => setNote((v) => !v)} /><Tool icon="undo-2" name="Undo" keys="Z" kind="gold" /></>}
      meter={q.points === undefined ? undefined : <StarMeter value={Number(q.points) || 0} marks={[1000, 2000, 3000]} label="Points" />}
      pad={q.pad === undefined ? undefined : <ArrowPad onStep={() => {}} />}>
      <div class="ui-example-board" />
      <Show when={note()}><ToolBubble anchor={tip()} icon="lightbulb" kind="tip" onClose={() => setNote(false)}>Follow the arrow to the next important move.</ToolBubble></Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="crates" onClose={() => setOver(null)} />}</Show>
      <Show when={q.lost !== undefined}><LostCard title="Out of shots" text="30 bubbles are still on the board. You can take back the last shot and aim again." undo={() => {}} again={() => {}} /></Show>
      <Show when={q.won !== undefined}>
        <WinDialog title={q.tip ? 'Well done!' : ['', 'Solved!', 'Great job!', 'Optimal!'][Number(q.won)]} stars={Number(q.won)} tip={!!q.tip} badges={q.won === '3' ? { first: 'Flawless', second: 'Optimal' } : {}} badgeRules={[{ name: 'Flawless', text: 'Solve the level with three stars, without an undo or a tip.' }, { name: 'Optimal', text: 'Solve it in the fewest moves possible, without an undo or a tip.' }]} best confetti="crate" others={others} level="Level 60"
          numbers={[{ value: '64', name: 'moves', good: q.won === '3', count: { to: 64, text: String } }, { value: '64', name: 'best possible' }, { value: '≤ 66', name: 'for 3 stars', good: q.won === '3' }]}
          text="The best possible solution, without a single undo. Outstanding!" back={{ href: '/dev/ui', label: 'Levels' }} again={() => {}} next={{ name: 'Next level', onNext: () => {} }} />
      </Show>
    </PlayFrame>
  );
}

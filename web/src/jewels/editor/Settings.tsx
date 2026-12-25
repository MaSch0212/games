// What a level of the Jewels editor is beside its cells: a level or a puzzle, its goals, how it is played, its size and
// its kinds of jewels. A slider that is dragged is one step for Undo.
import { For, Show, type JSX } from 'solid-js';
import { Choice } from '../../shared/ui/Choice';
import { Slider } from '../../shared/ui/Slider';
import { Toggle } from '../../shared/ui/Toggle';
import { JEWELS } from '../core/cells.js';
import { GoalSign } from '../game/Goals';
import { cellPicture, featurePicture, icePicture } from '../game/pictures';
import { fmt, t } from '../i18n';
import { asLevel, asPuzzle, colsOf, isPuzzle, LEAST, LEAST_COLORS, MOST, recolor, resize, setGoals, type Draft } from './grid';
import { MOST_FUSE } from './tools';
import './settings.css';

const MOST_POINTS = 10000, MOST_COLLECT = 60, MOST_LANTERNS = 40;

function Amount(props: { name: string; sign?: JSX.Element; value: number; min?: number; max: number; step?: number; onChange: (v: number) => void; onEnd?: () => void }) {
  const text = (v: number) => (v ? fmt(v) : t('setNone'));
  return (
    // (a slider dragged back to where it was tells no change: the end of the press ends the step too)
    <div class="jewels-set-number" onPointerUp={() => props.onEnd?.()} onPointerCancel={() => props.onEnd?.()}>
      <div><span title={props.name}>{props.sign ?? props.name}</span><b>{text(props.value)}</b></div>
      {/* a level made elsewhere may ask for more than the slider usually offers */}
      <Slider label={props.name} value={props.value} min={props.min ?? 0} max={Math.max(props.max, props.value)} step={props.step} text={text} onChange={props.onChange} onEnd={props.onEnd} />
    </div>
  );
}
const Switch = (props: { name: string; picture: string; on: boolean; onChange: (on: boolean) => void }) => (
  <div class="jewels-set-switch"><GoalSign sign={{ picture: props.picture }} /><span>{props.name}</span><Toggle label={props.name} on={props.on} onChange={props.onChange} /></div>
);

/** `onDraw`: while a slider is dragged, `onEnd` ends the step; `onChange`: a step of its own. */
export function Settings(props: { level: Draft; onChange: (l: Draft) => void; onDraw: (l: Draft) => void; onEnd: () => void; fuse: number; onFuse: (n: number) => void }) {
  const l = () => props.level, goals = () => l().goals, puzzle = () => isPuzzle(l());
  // what a drag began with: a board made smaller and larger again in one go has lost nothing
  let from: Draft | null = null;
  const draw = (f: (l: Draft) => Draft) => { from ??= l(); props.onDraw(f(from)); };
  const end = () => { from = null; props.onEnd(); };
  return (
    <div class="jewels-set">
      <Choice gold wide label={t('setKind')} value={puzzle() ? 'puzzle' : 'level'} options={[{ id: 'level', name: t('kindLevel') }, { id: 'puzzle', name: t('kindPuzzle') }]}
        onChange={(kind) => props.onChange((kind === 'puzzle' ? asPuzzle : asLevel)(l()))} />
      <h3>{t('goals')}</h3>
      <Show when={!puzzle()} fallback={<p>{t('goal.clear')}</p>}>
        <Amount name={t('setPoints')} value={goals().points ?? 0} max={MOST_POINTS} step={100} onChange={(points) => draw((d) => setGoals(d, { points }))} onEnd={end} />
        <div class="jewels-set-two">
          <For each={[...JEWELS].slice(0, l().colors)}>{(c) => (
            <Amount name={t(`jewel.${c}`)} sign={<GoalSign sign={{ picture: cellPicture(`${c}.`) }} />} value={goals().collect?.[c] ?? 0} max={MOST_COLLECT}
              onChange={(n) => draw((d) => setGoals(d, { collect: { ...d.goals.collect, [c]: n } }))} onEnd={end} />
          )}</For>
        </div>
        <Amount name={t('setLanterns')} value={goals().lanterns ?? 0} max={MOST_LANTERNS} onChange={(lanterns) => draw((d) => setGoals(d, { lanterns }))} onEnd={end} />
        <Switch name={t('setFrost')} picture={icePicture()} on={!!goals().frost} onChange={(frost) => props.onChange(setGoals(l(), { frost }))} />
        <Switch name={t('setKeys')} picture={cellPicture('K.')} on={!!goals().keys} onChange={(keys) => props.onChange(setGoals(l(), { keys }))} />
        <Switch name={t('setTreasure')} picture={featurePicture('treasure')} on={!!goals().treasure} onChange={(treasure) => props.onChange(setGoals(l(), { treasure }))} />
        <Switch name={t('setStones')} picture={featurePicture('stone')} on={!!goals().stones} onChange={(stones) => props.onChange(setGoals(l(), { stones }))} />
        <Switch name={t('setChains')} picture={featurePicture('chain')} on={!!goals().chains} onChange={(chains) => props.onChange(setGoals(l(), { chains }))} />
      </Show>
      <h3>{t('board')}</h3>
      <Choice gold wide label={t('setMove')} value={l().turn ? 'turn' : 'swap'} options={[{ id: 'swap', name: t('how.swap') }, { id: 'turn', name: t('how.turn') }]}
        onChange={(kind) => { const { turn, ...rest } = l(); props.onChange(kind === 'turn' ? { ...rest, turn: true } : rest); }} />
      <div class="jewels-set-two">
        <Amount name={t('setColumns')} value={colsOf(l())} min={LEAST} max={MOST} onChange={(n) => draw((d) => resize(d, n, d.rows.length))} onEnd={end} />
        <Amount name={t('setRows')} value={l().rows.length} min={LEAST} max={MOST} onChange={(n) => draw((d) => resize(d, colsOf(d), n))} onEnd={end} />
      </div>
      <Show when={!puzzle()}><Amount name={t('setColors')} value={l().colors} min={LEAST_COLORS} max={JEWELS.length} onChange={(n) => draw((d) => recolor(d, n))} onEnd={end} /></Show>
      <Amount name={t('setFuse')} value={props.fuse} min={1} max={MOST_FUSE} onChange={props.onFuse} />
    </div>
  );
}

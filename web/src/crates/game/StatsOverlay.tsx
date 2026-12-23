// The ?stats overlay (see stats.ts): what the game costs each second, in a corner of the game page. English only, a
// tool for whoever tests the game.
import { createSignal, onCleanup, Show } from 'solid-js';
import { watchStats, type Second } from './stats';

// share of one core, from milliseconds per second
const core = (msPerSecond: number) => `${(msPerSecond / 10).toFixed(msPerSecond < 100 ? 1 : 0)}%`;

export function StatsOverlay() {
  const [s, setS] = createSignal<Second | null>(null);
  onCleanup(watchStats(setS));
  return (
    <div class="crates-load" aria-hidden="true">
      <Show when={s()} fallback="measuring…">
        {(v) => (
          <>
            <div><b>{Math.round(v().fps)}</b> frames/s{v().fps >= 1 ? `, ${(v().drawMs / v().fps).toFixed(1)} ms each` : ''}</div>
            <div>drawing <b>{core(v().drawMs)}</b> of a core</div>
            <div>stuck check <b>{core(v().quickMs + v().workerMs)}</b> (page {core(v().quickMs)}, worker {core(v().workerMs)})</div>
            <div>tips <b>{core(v().tipMs)}</b></div>
            <div>timers late by up to <b>{Math.round(v().lateMs)}</b> ms</div>
            <Show when={v().pressure}><div>device load: <b>{v().pressure}</b></div></Show>
          </>
        )}
      </Show>
    </div>
  );
}

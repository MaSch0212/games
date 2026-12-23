// While a level is being made: Pim, a bar that runs, and Cancel. When none was found it says so, tries again on demand
// and leads to the Options. Leaving it stops the work.
import { createSignal, onCleanup, Show } from 'solid-js';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Pim } from '../ui/Pim';
import { t } from './endless-strings';
import './make-level.css';

export type Job<T> = { promise: Promise<T | null>; cancel(): void };

/** `make` starts the work, once when this appears and again for every "Try again"; null: it found none. `onOptions`: closes this and opens the Options (left out where there are none: then Cancel stands there). */
export function MakeLevel<T>(props: { make: () => Job<T>; onDone: (made: T) => void; onOptions?: () => void; onClose: () => void }) {
  const [failed, setFailed] = createSignal(false);
  let job: Job<T> | null = null;
  const start = () => {
    setFailed(false);
    const mine = (job = props.make());
    const settle = (made: T | null) => {
      if (job !== mine) return; // cancelled
      job = null;
      if (made) props.onDone(made);
      else setFailed(true);
    };
    mine.promise.then(settle, () => settle(null));
  };
  const stop = () => { const running = job; job = null; running?.cancel(); };
  start();
  onCleanup(stop);
  return (
    <Dialog class="ui-making" width={350} label={t(failed() ? 'notMade' : 'making')} title={t(failed() ? 'notMade' : 'making')} cross={false} onClose={failed() ? props.onClose : undefined}
      picture={<Pim size={96} mood={failed() ? 'shocked' : 'idle'} motion={failed() ? 'none' : 'bob'} />}
      actions={<>
        <Show when={failed() && props.onOptions} fallback={<Button sfx="close" onClick={() => { stop(); props.onClose(); }}>{t('cancel')}</Button>}>
          <Button icon="sliders-horizontal" sfx="open" onClick={() => props.onOptions?.()}>{t('options')}</Button>
        </Show>
        <Show when={failed()}><Button kind="gold" icon="rotate-ccw" onClick={start}>{t('again')}</Button></Show>
      </>}>
      <p role="status">{t(failed() ? 'notMadeText' : 'makingText')}</p>
      <Show when={!failed()} fallback={<p>{t('notMadeMore')}</p>}><span class="ui-making-run" aria-hidden="true"><i /></span></Show>
    </Dialog>
  );
}

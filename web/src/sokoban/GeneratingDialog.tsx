import { onCleanup } from 'solid-js';
import { endless, type Job } from './state/endless';
import { t } from './i18n';
import type { EndlessSettings, LevelDef } from './state/types';

/** Generates one level while it is shown (an endless level unless `generate` says otherwise); leaving it (or Cancel)
 *  stops the job. */
export function GeneratingDialog<T = LevelDef>(props: {
  settings: EndlessSettings;
  onDone: (result: T) => void;
  onClose: () => void;
  generate?: (s: EndlessSettings) => { promise: Promise<T | null>; cancel(): void };
}) {
  let gone = false;
  const job = (props.generate ?? (endless.generate as (s: EndlessSettings) => Job))(props.settings) as { promise: Promise<T | null>; cancel(): void };
  job.promise.then((def) => {
    if (gone) return;
    if (def) props.onDone(def);
    else { alert(t('genFailed')); props.onClose(); }
  });
  const stop = () => { gone = true; job.cancel(); };
  onCleanup(stop);
  return (
    <div class="overlay">
      <div class="dialog">
        <div class="spinner" aria-hidden="true" />
        <h2>{t('generating')}</h2>
        <p class="muted">{t('generatingNote')}</p>
        <div class="row"><button type="button" onClick={() => { stop(); props.onClose(); }}>{t('cancel')}</button></div>
      </div>
    </div>
  );
}

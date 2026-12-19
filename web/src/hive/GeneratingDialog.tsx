// Makes one Endless level while it is shown; leaving it (or Cancel) stops the job.
import { onCleanup } from 'solid-js';
import { t } from './i18n';
import type { HiveLevel } from './levels';
import { endless, type EndlessSettings } from './state/endless';

export function GeneratingDialog(props: { settings: EndlessSettings; onDone: (level: HiveLevel) => void; onClose: () => void }) {
  let gone = false;
  const job = endless.generate(props.settings);
  job.promise.then((level) => {
    if (gone) return;
    if (level) props.onDone(level);
    else { alert(t('genFailed')); props.onClose(); }
  });
  const stop = () => { gone = true; job.cancel(); };
  onCleanup(stop);
  return (
    <div class="overlay">
      <div class="dialog" role="dialog" aria-live="polite">
        <div class="spinner" aria-hidden="true" />
        <h2>{t('generating')}</h2>
        <p class="muted">{t('generatingNote')}</p>
        <div class="row"><button type="button" data-sfx="close" onClick={() => { stop(); props.onClose(); }}>{t('cancel')}</button></div>
      </div>
    </div>
  );
}

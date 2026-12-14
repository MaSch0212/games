// Offers to switch to a new app version. Shown on the overview pages only: reloading would restart an open level.
// A banner that slides in and glows, so players notice it; reloading stays their choice.
import { Show } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { pendingUpdate } from './pwa';

const { t } = createI18n({
  en: { title: 'Update available', text: 'A new version is ready. Updating takes a second.', reload: 'Update now' },
  de: { title: 'Update verfügbar', text: 'Eine neue Version ist bereit. Das Aktualisieren dauert nur einen Moment.', reload: 'Jetzt aktualisieren' },
});

export function UpdateNotice() {
  return (
    <Show when={pendingUpdate()}>
      {(apply) => (
        <div class="update-notice" role="status">
          <span class="update-icon"><Icon name="sparkles" /></span>
          <span class="update-text">
            <b>{t('title')}</b>
            <span>{t('text')}</span>
          </span>
          <button type="button" class="primary" onClick={() => apply()()}><Icon name="rotate-ccw" /> <span>{t('reload')}</span></button>
        </div>
      )}
    </Show>
  );
}

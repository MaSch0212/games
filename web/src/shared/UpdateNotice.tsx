// Offers to switch to a new app version. Shown on the overview pages only: reloading would restart an open level.
import { Show } from 'solid-js';
import { createI18n } from './i18n';
import { pendingUpdate } from './pwa';

const { t } = createI18n({
  en: { text: 'A new version is ready.', reload: 'Reload' },
  de: { text: 'Eine neue Version ist bereit.', reload: 'Neu laden' },
});

export function UpdateNotice() {
  return (
    <Show when={pendingUpdate()}>
      {(apply) => (
        <p class="update-notice" role="status">
          <span>{t('text')}</span>
          <button type="button" onClick={() => apply()()}>{t('reload')}</button>
        </p>
      )}
    </Show>
  );
}

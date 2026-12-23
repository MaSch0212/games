// A new version is ready: on the home page and the games' overviews, never in a level, which reloading would start over.
import { createI18n } from './i18n';
import { pendingUpdate, updateLater } from './pwa';
import { Button } from './ui/Button';
import { Message } from './ui/Message';

const { t } = createI18n({
  en: { update: 'A new version is ready', updateText: 'Updating takes a second.', updateNow: 'Update now', later: 'Later' },
  de: { update: 'Eine neue Version ist bereit', updateText: 'Das Aktualisieren dauert nur einen Moment.', updateNow: 'Jetzt aktualisieren', later: 'Später' },
});

export const UpdateMessage = () => (
  <Message status icon="sparkles" title={t('update')} text={t('updateText')} cross={t('later')} onClose={updateLater}>
    <div class="ui-msg-go"><Button kind="gold" icon="rotate-ccw" onClick={() => pendingUpdate()?.()}>{t('updateNow')}</Button></div>
  </Message>
);

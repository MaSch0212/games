// iOS has no install prompt, so say how to put the app on the home screen: a card on the home page (home/Messages.tsx),
// this line on the Crates overview. Closed in one place, it is gone in both, for good.
import { createSignal, Show } from 'solid-js';
import { createI18n } from './i18n';

const KEY = 'games.installHint';
const { t } = createI18n({
  en: { text: 'Install: tap Share, then “Add to Home Screen”. The app then also works offline.', dismiss: 'Dismiss' },
  de: { text: 'Installieren: Auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Die App funktioniert dann auch offline.', dismiss: 'Ausblenden' },
});

export function offerInstall(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  try {
    return ios && !installed && !localStorage.getItem(KEY);
  } catch {
    return ios && !installed;
  }
}

export function dismissInstall() {
  try { localStorage.setItem(KEY, 'dismissed'); } catch { /* storage unavailable */ }
}

export function InstallHint() {
  const [show, setShow] = createSignal(offerInstall());
  const dismiss = () => {
    setShow(false);
    dismissInstall();
  };
  return (
    <Show when={show()}>
      <p class="install-hint" role="note">
        <span>{t('text')}</span>
        <button type="button" aria-label={t('dismiss')} onClick={dismiss}>×</button>
      </p>
    </Show>
  );
}

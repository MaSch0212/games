// What the player sees of signing in: the provider buttons, the question at the first start and the message after
// coming back from a provider. Nothing of it shows when the server offers no provider.
import { A, useSearchParams } from '@solidjs/router';
import { For, onCleanup, Show } from 'solid-js';
import { playWithoutSignIn, providers, shouldAsk, signInEnabled, signInHref, type Provider } from './account';
import { createI18n } from './i18n';
import { Icon } from './Icon';

export const { t } = createI18n({
  en: {
    'p.google': 'Google', 'p.microsoft': 'Microsoft', 'p.apple': 'Apple', 'p.github': 'GitHub',
    continueWith: 'Continue with {p}', linkWith: 'Link {p}',
    askTitle: 'Sync your progress?', askText: 'Sign in to keep your progress on all your devices. You can also play without an account: your progress then stays on this device.',
    askLater: 'You can sign in later in the settings.', playWithout: 'Play without signing in',
    'signin.ok': 'Signed in. Your progress now syncs across your devices.', 'signin.failed': 'Signing in did not work. Please try again.',
    'signin.cancelled': 'Signing in was cancelled.', dismiss: 'Dismiss', settings: 'Settings',
  },
  de: {
    continueWith: 'Weiter mit {p}', linkWith: '{p} verknüpfen',
    askTitle: 'Fortschritt synchronisieren?', askText: 'Melde dich an, um deinen Fortschritt auf all deinen Geräten zu haben. Du kannst auch ohne Konto spielen: Dein Fortschritt bleibt dann auf diesem Gerät.',
    askLater: 'Anmelden kannst du dich auch später in den Einstellungen.', playWithout: 'Ohne Anmeldung spielen',
    'signin.ok': 'Angemeldet. Dein Fortschritt wird jetzt zwischen deinen Geräten synchronisiert.', 'signin.failed': 'Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.',
    'signin.cancelled': 'Die Anmeldung wurde abgebrochen.', dismiss: 'Ausblenden', settings: 'Einstellungen',
  },
});

export const providerName = (p: Provider) => t('p.' + p);

/** One button per provider; links, as signing in leaves the app for the provider's page. */
export function SignInButtons(props: { only?: Provider[]; link?: boolean; returnTo?: string }) {
  const list = () => providers().filter((p) => !props.only || props.only.includes(p));
  return (
    <div class="signin-buttons">
      <For each={list()}>
        {(p) => (
          <a class={`signin-button ${p}`} href={signInHref(p, { link: props.link, returnTo: props.returnTo })} rel="nofollow external">
            <svg class="logo" aria-hidden="true"><use href={`/icons.svg#logo-${p}`} /></svg>
            <span>{t(props.link ? 'linkWith' : 'continueWith', { p: providerName(p) })}</span>
          </a>
        )}
      </For>
    </div>
  );
}

/** Asks once whether to sign in. Either answer is remembered. */
export function AccountPrompt() {
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && shouldAsk()) playWithoutSignIn(); };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));
  return (
    <Show when={shouldAsk()}>
      <div class="overlay">
        <div class="dialog account-prompt" role="dialog" aria-modal="true" aria-labelledby="account-prompt-title">
          <div class="prompt-icon"><Icon name="cloud" /></div>
          <h2 id="account-prompt-title">{t('askTitle')}</h2>
          <p class="muted">{t('askText')}</p>
          <SignInButtons />
          <button type="button" class="play-without" onClick={playWithoutSignIn}>{t('playWithout')}</button>
          <p class="muted small">{t('askLater')}</p>
        </div>
      </div>
    </Show>
  );
}

/** After coming back from a provider: says how it went, once. */
export function SignInNotice() {
  const [params, setParams] = useSearchParams();
  const result = () => {
    const r = params.signin;
    return r === 'ok' || r === 'failed' || r === 'cancelled' ? r : null;
  };
  return (
    <Show when={result()}>
      {(r) => (
        <p class={`signin-notice ${r()}`} role="status">
          <span>{t('signin.' + r())}</span>
          <button type="button" aria-label={t('dismiss')} onClick={() => setParams({ signin: undefined }, { replace: true, scroll: false })}>×</button>
        </p>
      )}
    </Show>
  );
}

/** The gear in a page's header; only there when signing in is possible (the settings hold nothing else yet). */
export function SettingsLink(props: { fallback?: boolean }) {
  return (
    <Show when={signInEnabled()} fallback={props.fallback ? <span class="head-spacer" aria-hidden="true" /> : undefined}>
      <A class="settings-link" href="/settings" aria-label={t('settings')} title={t('settings')}>
        <Icon name="settings" />
      </A>
    </Show>
  );
}

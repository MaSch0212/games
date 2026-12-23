// What the player sees of signing in: the provider buttons, the username and the message after coming back from a
// provider. The questions whether to sign in and for a username are cards on the home page (home/Messages.tsx). Nothing of
// it shows when the server offers no provider.
import { A, useSearchParams } from '@solidjs/router';
import { createSignal, For, Show } from 'solid-js';
import {
  cleanUsername, providers, saveUsername, signInEnabled, signInHref, username, USERNAME, type Provider, type UsernameResult,
} from './account';
import { createI18n } from './i18n';
import { useCameFrom } from './BackLink';
import { Icon } from './Icon';

export const { t } = createI18n({
  en: {
    'p.google': 'Google', 'p.microsoft': 'Microsoft', 'p.apple': 'Apple', 'p.github': 'GitHub', 'p.dev': 'Test sign-in (dev)',
    continueWith: 'Continue with {p}', linkWith: 'Link {p}',
    'signin.ok': 'Signed in. Your progress now syncs across your devices.', 'signin.failed': 'Signing in did not work. Please try again.',
    'signin.cancelled': 'Signing in was cancelled.', dismiss: 'Dismiss', settings: 'Settings', leaderboard: 'Leaderboard', achievements: 'Achievements', howTo: 'How to play',
    unameLabel: 'Username', unameHint: '3 to 20 letters, digits, spaces, dots, dashes or underscores',
    unameSave: 'Save', unameRemove: 'Remove', unameClear: 'Remove my username', unameClose: 'Close', unameStay: 'Close, stay without a username',
    'uname.taken': 'That username is taken. Please choose another.', 'uname.invalid': 'Use 3 to 20 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit.',
    'uname.failed': 'That did not work. Check your connection and try again.', 'uname.ok': 'Saved.',
  },
  de: {
    'p.dev': 'Test-Anmeldung (Entwicklung)', continueWith: 'Weiter mit {p}', linkWith: '{p} verknüpfen',
    'signin.ok': 'Angemeldet. Dein Fortschritt wird jetzt zwischen deinen Geräten synchronisiert.', 'signin.failed': 'Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.',
    'signin.cancelled': 'Die Anmeldung wurde abgebrochen.', dismiss: 'Ausblenden', settings: 'Einstellungen', leaderboard: 'Bestenliste', achievements: 'Erfolge', howTo: 'Spielanleitung',
    unameLabel: 'Benutzername', unameHint: '3 bis 20 Buchstaben, Ziffern, Leerzeichen, Punkte, Binde- oder Unterstriche',
    unameSave: 'Speichern', unameRemove: 'Entfernen', unameClear: 'Meinen Benutzernamen entfernen', unameClose: 'Schließen', unameStay: 'Schließen, ohne Benutzernamen bleiben',
    'uname.taken': 'Dieser Benutzername ist vergeben. Bitte wähle einen anderen.', 'uname.invalid': 'Verwende 3 bis 20 Buchstaben, Ziffern, Leerzeichen, Punkte, Binde- oder Unterstriche, beginnend mit einem Buchstaben oder einer Ziffer.',
    'uname.failed': 'Das hat nicht geklappt. Prüfe die Verbindung und versuche es erneut.', 'uname.ok': 'Gespeichert.',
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

/**
 * The username input with its save button. Empty and saved takes the player off the leaderboard (only offered with
 * removable). onSaved runs after the server took it.
 */
export function UsernameForm(props: { removable?: boolean; autofocus?: boolean; onSaved?: () => void }) {
  // follows the stored name (it may arrive after the form opened) until the player types
  const [typed, setTyped] = createSignal<string | null>(null);
  const value = () => typed() ?? username() ?? '';
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal<UsernameResult | null>(null);
  const changed = () => cleanUsername(value()) !== (username() ?? '');
  const valid = () => USERNAME.test(cleanUsername(value()));
  const submit = async (name: string) => {
    setBusy(true);
    const r = await saveUsername(name);
    setBusy(false);
    setResult(r);
    if (r === 'ok') {
      setTyped(null);
      props.onSaved?.();
    }
  };
  return (
    <form class="username-form" onSubmit={(e) => { e.preventDefault(); if (valid() && changed()) void submit(value()); }}>
      <label for="username-input">{t('unameLabel')}</label>
      <div class="username-row">
        <input id="username-input" type="text" autocomplete="nickname" maxLength={40} spellcheck={false} autofocus={props.autofocus}
          value={value()} onInput={(e) => { setTyped(e.currentTarget.value); setResult(null); }}
          aria-describedby="username-hint" aria-invalid={result() === 'invalid' || result() === 'taken' ? 'true' : undefined} />
        <button type="submit" class="primary" disabled={busy() || !valid() || !changed()}>{t('unameSave')}</button>
        <Show when={props.removable && username()}>
          <button type="button" disabled={busy()} onClick={() => void submit('')}>{t('unameRemove')}</button>
        </Show>
      </div>
      <Show when={result() && result() !== 'ok'} fallback={
        <p id="username-hint" class="muted small" role="status">{result() === 'ok' ? t('uname.ok') : t('unameHint')}</p>
      }>
        <p id="username-hint" class="error small" role="alert">{t('uname.' + result())}</p>
      </Show>
    </form>
  );
}

/**
 * The right side of a page's header: the podium to the leaderboard (opened on the page's game; only when signing in is
 * possible, as without accounts there is no leaderboard) and the gear to the settings.
 */
/** The icons at the right of a page's title: (onHelp: the game's help, with what the player has found so far), the achievements, the leaderboard, the settings. */
export function HeadLinks(props: { game?: string; onHelp?: () => void }) {
  const cameFrom = useCameFrom();
  return (
    <span class="head-links">
      <Show when={props.onHelp}>
        {(help) => <button type="button" class="head-link" aria-label={t('howTo')} title={t('howTo')} onClick={() => help()()}><Icon name="help" /></button>}
      </Show>
      <A class="head-link" href={props.game ? `/achievements#${props.game}` : '/achievements'} state={cameFrom()} aria-label={t('achievements')} title={t('achievements')}>
        <Icon name="medal" />
      </A>
      <Show when={signInEnabled()}>
        <A class="head-link" href={props.game ? `/leaderboard#${props.game}` : '/leaderboard'} state={cameFrom()} aria-label={t('leaderboard')} title={t('leaderboard')}>
          <Icon name="podium" />
        </A>
      </Show>
      <A class="head-link" href="/settings" state={cameFrom()} aria-label={t('settings')} title={t('settings')}>
        <Icon name="settings" />
      </A>
    </span>
  );
}

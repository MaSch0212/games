// What the player sees of signing in: the provider buttons, the question at the first start and the message after
// coming back from a provider. Nothing of it shows when the server offers no provider.
import { A, useSearchParams } from '@solidjs/router';
import { createSignal, For, onCleanup, Show } from 'solid-js';
import {
  accountChecked, cleanUsername, playWithoutSignIn, providers, saveUsername, shouldAsk, shouldAskUsername, signInEnabled, signInHref, skipUsername,
  username, USERNAME, type Provider, type UsernameResult,
} from './account';
import { createI18n } from './i18n';
import { useCameFrom } from './BackLink';
import { Icon } from './Icon';

export const { t } = createI18n({
  en: {
    'p.google': 'Google', 'p.microsoft': 'Microsoft', 'p.apple': 'Apple', 'p.github': 'GitHub', 'p.dev': 'Test sign-in (dev)',
    continueWith: 'Continue with {p}', linkWith: 'Link {p}',
    askTitle: 'Sync your progress?', askText: 'Sign in to keep your progress on all your devices. You can also play without an account: your progress then stays on this device.',
    askLater: 'You can sign in later in the settings.', playWithout: 'Play without signing in',
    'signin.ok': 'Signed in. Your progress now syncs across your devices.', 'signin.failed': 'Signing in did not work. Please try again.',
    'signin.cancelled': 'Signing in was cancelled.', dismiss: 'Dismiss', settings: 'Settings', leaderboard: 'Leaderboard', achievements: 'Achievements', howTo: 'How to play',
    unameTitle: 'Choose a username', unameText: 'It is shown in the leaderboard. Your real name is never shown to anyone else.',
    unameNone: 'Without a username you do not appear in the leaderboard. You can choose one later in the settings.',
    unameLabel: 'Username', unameHint: '3 to 20 letters, digits, spaces, dots, dashes or underscores',
    unameSave: 'Save', unameSkip: 'No username', unameRemove: 'Remove',
    'uname.taken': 'That username is taken. Please choose another.', 'uname.invalid': 'Use 3 to 20 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit.',
    'uname.failed': 'That did not work. Check your connection and try again.', 'uname.ok': 'Saved.',
  },
  de: {
    'p.dev': 'Test-Anmeldung (Entwicklung)', continueWith: 'Weiter mit {p}', linkWith: '{p} verknüpfen',
    askTitle: 'Fortschritt synchronisieren?', askText: 'Melde dich an, um deinen Fortschritt auf all deinen Geräten zu haben. Du kannst auch ohne Konto spielen: Dein Fortschritt bleibt dann auf diesem Gerät.',
    askLater: 'Anmelden kannst du dich auch später in den Einstellungen.', playWithout: 'Ohne Anmeldung spielen',
    'signin.ok': 'Angemeldet. Dein Fortschritt wird jetzt zwischen deinen Geräten synchronisiert.', 'signin.failed': 'Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.',
    'signin.cancelled': 'Die Anmeldung wurde abgebrochen.', dismiss: 'Ausblenden', settings: 'Einstellungen', leaderboard: 'Bestenliste', achievements: 'Erfolge', howTo: 'Spielanleitung',
    unameTitle: 'Wähle einen Benutzernamen', unameText: 'Er wird in der Bestenliste angezeigt. Dein echter Name wird niemand anderem gezeigt.',
    unameNone: 'Ohne Benutzernamen erscheinst du nicht in der Bestenliste. Du kannst später in den Einstellungen einen wählen.',
    unameLabel: 'Benutzername', unameHint: '3 bis 20 Buchstaben, Ziffern, Leerzeichen, Punkte, Binde- oder Unterstriche',
    unameSave: 'Speichern', unameSkip: 'Kein Benutzername', unameRemove: 'Entfernen',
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

// How many sign-in or username prompts the page has: what comes after them at the first start (the sound setup) waits
// while one of them asks.
const [prompts, setPrompts] = createSignal(0);
function countPrompt() { setPrompts((n) => n + 1); onCleanup(() => setPrompts((n) => n - 1)); }
/** Whether a prompt about the account is on screen, or will be once the server answered. */
export const accountPromptOpen = () => prompts() > 0 && (!accountChecked() || shouldAsk() || shouldAskUsername());

/** Asks once whether to sign in. Either answer is remembered. */
export function AccountPrompt() {
  countPrompt();
  // (caught first: a dialog underneath, or the one that comes next, must not close with it)
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && shouldAsk()) { e.stopImmediatePropagation(); if (!e.repeat) playWithoutSignIn(); } };
  window.addEventListener('keydown', onKey, true);
  onCleanup(() => window.removeEventListener('keydown', onKey, true));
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

/** Asks a signed-in player once for a username. "No username" is remembered with the account. */
export function UsernamePrompt() {
  countPrompt();
  return (
    <Show when={shouldAskUsername()}>
      <div class="overlay">
        <div class="dialog account-prompt username-prompt" role="dialog" aria-modal="true" aria-labelledby="username-prompt-title">
          <div class="prompt-icon"><Icon name="podium" /></div>
          <h2 id="username-prompt-title">{t('unameTitle')}</h2>
          <p class="muted">{t('unameText')}</p>
          <UsernameForm autofocus />
          <button type="button" class="play-without" onClick={() => void skipUsername()}>{t('unameSkip')}</button>
          <p class="muted small">{t('unameNone')}</p>
        </div>
      </div>
    </Show>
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

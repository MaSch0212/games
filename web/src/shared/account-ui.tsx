// What the player sees of signing in: the provider buttons and the message after coming back from a provider; the
// username is in UsernameField.tsx. The questions whether to sign in and for a username are cards on the home page (home/Messages.tsx). Nothing of
// it shows when the server offers no provider.
import { A, useLocation, useSearchParams } from '@solidjs/router';
import { createEffect, For, Show } from 'solid-js';
import { achievements } from '../achievements/store';
import { providers, signInEnabled, signInHref, type Provider } from './account';
import { createI18n } from './i18n';
import { useCameFrom } from './BackLink';
import { Icon } from './Icon';
import { Button } from './ui/Button';
import './account-ui.css';

export const { t } = createI18n({
  en: {
    'p.google': 'Google', 'p.microsoft': 'Microsoft', 'p.apple': 'Apple', 'p.github': 'GitHub', 'p.dev': 'Test sign-in (dev)',
    continueWith: 'Continue with {p}', linkWith: 'Link {p}',
    'signin.ok': 'Signed in. Your progress now syncs across your devices.', 'signin.failed': 'Signing in did not work. Please try again.',
    'signin.cancelled': 'Signing in was cancelled.',
    'signin.ok.title': 'You are signed in', 'signin.ok.text': 'Your progress now syncs across your devices.',
    'signin.failed.title': 'Signing in did not work', 'signin.failed.text': 'Nothing is lost. Try again in a moment.',
    'signin.cancelled.title': 'Signing in was cancelled', 'signin.cancelled.text': 'You can sign in at any time in the settings.',
    dismiss: 'Dismiss', settings: 'Settings', leaderboard: 'Leaderboard', achievements: 'Achievements', howTo: 'How to play',
    unameLabel: 'Username', unameHint: '3 to 20 letters, digits, spaces, dots, dashes or underscores',
    unameSave: 'Save', unameClear: 'Remove my username', unameClose: 'Close', unameStay: 'Close, stay without a username',
    'uname.taken': 'That username is taken. Please choose another.', 'uname.invalid': 'Use 3 to 20 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit.',
    'uname.failed': 'That did not work. Check your connection and try again.',
  },
  de: {
    'p.dev': 'Test-Anmeldung (Entwicklung)', continueWith: 'Weiter mit {p}', linkWith: '{p} verknüpfen',
    'signin.ok': 'Angemeldet. Dein Fortschritt wird jetzt zwischen deinen Geräten synchronisiert.', 'signin.failed': 'Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.',
    'signin.cancelled': 'Die Anmeldung wurde abgebrochen.',
    'signin.ok.title': 'Du bist angemeldet', 'signin.ok.text': 'Dein Fortschritt ist jetzt auf all deinen Geräten.',
    'signin.failed.title': 'Die Anmeldung hat nicht geklappt', 'signin.failed.text': 'Es ist nichts verloren. Versuche es gleich noch einmal.',
    'signin.cancelled.title': 'Die Anmeldung wurde abgebrochen', 'signin.cancelled.text': 'Anmelden kannst du dich jederzeit in den Einstellungen.',
    dismiss: 'Ausblenden', settings: 'Einstellungen', leaderboard: 'Bestenliste', achievements: 'Erfolge', howTo: 'Spielanleitung',
    unameLabel: 'Benutzername', unameHint: '3 bis 20 Buchstaben, Ziffern, Leerzeichen, Punkte, Binde- oder Unterstriche',
    unameSave: 'Speichern', unameClear: 'Meinen Benutzernamen entfernen', unameClose: 'Schließen', unameStay: 'Schließen, ohne Benutzernamen bleiben',
    'uname.taken': 'Dieser Benutzername ist vergeben. Bitte wähle einen anderen.', 'uname.invalid': 'Verwende 3 bis 20 Buchstaben, Ziffern, Leerzeichen, Punkte, Binde- oder Unterstriche, beginnend mit einem Buchstaben oder einer Ziffer.',
    'uname.failed': 'Das hat nicht geklappt. Prüfe die Verbindung und versuche es erneut.',
  },
});

export const providerName = (p: Provider) => t('p.' + p);

/** One button per provider; links, as signing in leaves the app for the provider's page. */
export const SignInButtons = (props: { sure?: () => Promise<boolean> }) => (
  <div class="ui-signin"><For each={providers()}>{(p) => <SignInLink provider={p} sure={props.sure} name={t('continueWith', { p: providerName(p) })} logo />}</For></div>
);

/**
 * The link that signs in with a provider, or with `link` adds it to the account; it comes back to this page. `text`: shorter
 * than its `name`. `sure`: asked before the page is left (something would be lost).
 */
export function SignInLink(props: { provider: Provider; name: string; text?: string; link?: boolean; logo?: boolean; sure?: () => Promise<boolean> }) {
  const go = async (e: MouseEvent) => {
    if (!props.sure || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a tab of its own ends nothing here
    e.preventDefault();
    const href = (e.currentTarget as HTMLAnchorElement).href;
    if (await props.sure()) location.assign(href);
  };
  return (
    <a class="ui-btn ui-raised ui-pill" href={signInHref(props.provider, { link: props.link })} rel="nofollow external" aria-label={props.name} onClick={(e) => void go(e)}>
      <Show when={props.logo}><Icon name={`logo-${props.provider}`} class="ui-i" /></Show>
      <span class="ui-btn-text">{props.text ?? props.name}</span>
    </a>
  );
}

const RESULT = { ok: 'circle-check', failed: 'alert', cancelled: 'info' } as const;

const resultOf = (r: unknown) => (typeof r === 'string' && Object.hasOwn(RESULT, r) ? (r as keyof typeof RESULT) : null);
const TONE = { ok: 'ok', failed: 'bad', cancelled: 'quiet' } as const;
/** These pages say it themselves. */
const OWN_WORDS = ['/', '/settings', '/leaderboard'];

/** Back from a provider in a level, an editor or anywhere else a page has no place for it: the pop-up says how it went. */
export function SignInPopUp() {
  const location = useLocation(), [params, setParams] = useSearchParams();
  createEffect(() => {
    const r = resultOf(params.signin);
    if (!r || OWN_WORDS.includes(location.pathname)) return;
    achievements.push({ notice: { tone: TONE[r], icon: RESULT[r], title: t(`signin.${r}.title`), text: t(`signin.${r}.text`), href: '/settings#account' } });
    setParams({ signin: undefined }, { replace: true, scroll: false });
  });
  return null;
}

/** After coming back from a provider: says how it went, once. */
export function SignInNotice() {
  const [params, setParams] = useSearchParams();
  const result = () => resultOf(params.signin);
  return (
    <Show when={result()}>
      {(r) => (
        <div class="ui-signin-notice" data-result={r()} role="status">
          <Icon name={RESULT[r()]} class="ui-i" />
          <span>{t('signin.' + r())}</span>
          <Button shape="round" kind="quiet" icon="x" label={t('dismiss')} sfx="close" onClick={() => setParams({ signin: undefined }, { replace: true, scroll: false })} />
        </div>
      )}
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

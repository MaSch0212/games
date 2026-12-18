// Settings: sound and music, the look, the language, and while the server offers signing in the account and the username for the leaderboard.
import { A } from '@solidjs/router';
import { createSignal, For, Match, Show, Switch } from 'solid-js';
import { deleteAccount, identities, PROVIDERS, providers, signedIn, signInEnabled, signOut, sync, unlink, type Provider } from '../shared/account';
import { providerName, SignInButtons, SignInNotice, UsernameForm } from '../shared/account-ui';
import { chosenLang, createI18n, LANGUAGES, setLang } from '../shared/i18n';
import { audioPrefs, setOn, setVolume, sfx, type Channel } from '../shared/audio';
import { BackLink, useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { chosenTheme, setTheme, type Theme } from '../shared/theme';
import { HOLIDAY_ICON, HOLIDAYS, holidaysOn, previewHoliday, previewShown, setHolidaysOn, type Preview } from '../shared/holiday';
import { usePageClass } from '../shared/page';
import { Wardrobe } from '../sokoban/Wardrobe';
import { tr } from '../sokoban/i18n';
import { testing } from '../sokoban/state/testing';

const { t, lang } = createI18n({
  en: {
    title: 'Settings', back: 'Games', account: 'Account',
    outText: 'Sign in to sync your progress across your devices. What you played on this device so far is kept and added to your account.',
    signedInWith: 'Signed in with', remove: 'Remove', removeLabel: 'Remove {p}',
    linkTitle: 'Link another sign-in', linkText: 'Then you can sign in with either. If that account already has progress, both are combined.',
    'sync.idle': 'Not synced yet', 'sync.syncing': 'Syncing…', 'sync.ok': 'Synced {when}', 'sync.offline': 'Offline: syncs when the connection is back',
    'sync.error': 'Could not sync. It is tried again later.', justNow: 'just now',
    signOut: 'Sign out', signOutText: 'Your progress stays on this device.',
    delete: 'Delete account', deleteConfirm: 'Delete your account and the progress stored with it? The progress on this device stays.',
    failed: 'That did not work. Check your connection and try again.',
    leaderboard: 'Leaderboard', usernameText: 'Your username is shown in the leaderboard; your real name never is. Without a username you do not appear there.',
    openLeaderboard: 'Open the leaderboard',
    language: 'Language', langDevice: 'Device language',
    sound: 'Sound', sfx: 'Sound effects', music: 'Music', mute: 'Mute: {what}', unmute: 'Turn on: {what}', volume: 'Volume: {what}',
    soundCredits: 'Sounds by Kenney, music by MintoDog, both free to use (CC0).',
    appearance: 'Appearance', themeDevice: 'Like the device', themeLight: 'Light', themeDark: 'Dark',
    holidays: 'Holiday decorations', on: 'On', off: 'Off', wardrobe: "Pim's wardrobe",
    preview: 'Show the decorations of', previewNone: 'Today (the real date)', previewAdvent: 'Advent', previewEve: 'Christmas Eve',
    previewText: 'Testing mode: moves the holidays to that day on this device. The daily challenges keep the real date.',
    wardrobeText: "Pim is the one pushing the boxes and loading the cannon. Win a level on a holiday and its outfit stays in Pim's wardrobe, to wear any day.",
    holidaysText: 'Snow at Christmas, fireworks at New Year, eggs at Easter and more on the days they belong to. Only the looks change, never the levels.',
  },
  de: {
    title: 'Einstellungen', back: 'Spiele', account: 'Konto',
    outText: 'Melde dich an, um deinen Fortschritt zwischen deinen Geräten zu synchronisieren. Was du bisher auf diesem Gerät gespielt hast, bleibt erhalten und kommt in dein Konto.',
    signedInWith: 'Angemeldet mit', remove: 'Entfernen', removeLabel: '{p} entfernen',
    linkTitle: 'Weitere Anmeldung verknüpfen', linkText: 'Dann kannst du dich mit jeder davon anmelden. Hat dieses Konto schon Fortschritt, wird beides zusammengeführt.',
    'sync.idle': 'Noch nicht synchronisiert', 'sync.syncing': 'Wird synchronisiert…', 'sync.ok': 'Synchronisiert {when}', 'sync.offline': 'Offline: wird synchronisiert, sobald die Verbindung zurück ist',
    'sync.error': 'Synchronisieren hat nicht geklappt. Es wird später erneut versucht.', justNow: 'gerade eben',
    signOut: 'Abmelden', signOutText: 'Dein Fortschritt bleibt auf diesem Gerät.',
    delete: 'Konto löschen', deleteConfirm: 'Dein Konto und den darin gespeicherten Fortschritt löschen? Der Fortschritt auf diesem Gerät bleibt.',
    failed: 'Das hat nicht geklappt. Prüfe die Verbindung und versuche es erneut.',
    leaderboard: 'Bestenliste', usernameText: 'Dein Benutzername wird in der Bestenliste angezeigt, dein echter Name nie. Ohne Benutzernamen erscheinst du dort nicht.',
    openLeaderboard: 'Zur Bestenliste',
    language: 'Sprache', langDevice: 'Sprache des Geräts',
    sound: 'Ton', sfx: 'Soundeffekte', music: 'Musik', mute: 'Stumm: {what}', unmute: 'Einschalten: {what}', volume: 'Lautstärke: {what}',
    soundCredits: 'Sounds von Kenney, Musik von MintoDog, beide frei verwendbar (CC0).',
    appearance: 'Darstellung', themeDevice: 'Wie das Gerät', themeLight: 'Hell', themeDark: 'Dunkel',
    holidays: 'Feiertagsschmuck', on: 'An', off: 'Aus', wardrobe: 'Pims Kleiderschrank',
    preview: 'Schmuck zeigen von', previewNone: 'Heute (das echte Datum)', previewAdvent: 'Advent', previewEve: 'Heiligabend',
    previewText: 'Testmodus: verschiebt die Feiertage auf diesem Gerät auf diesen Tag. Die täglichen Challenges behalten das echte Datum.',
    wardrobeText: 'Pim schiebt die Kisten und lädt die Kanone. Gewinne an einem Feiertag ein Level, dann bleibt sein Outfit in Pims Kleiderschrank und Pim kann es an jedem Tag tragen.',
    holidaysText: 'Schnee an Weihnachten, Feuerwerk an Silvester, Eier an Ostern und mehr an den passenden Tagen. Nur das Aussehen ändert sich, nie die Level.',
  },
});

function when(at: number | undefined): string {
  if (!at) return '';
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return t('justNow');
  const rel = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (minutes < 60) return rel.format(-minutes, 'minute');
  if (minutes < 60 * 24) return rel.format(-Math.round(minutes / 60), 'hour');
  return new Date(at).toLocaleDateString(lang);
}

/** A channel's switch (the speaker or note, crossed out when off), its volume and the volume in per cent. */
function VolumeRow(props: { channel: Channel; icon: string; label: string }) {
  const p = () => audioPrefs()[props.channel];
  const on = () => p().on && p().volume > 0;
  const toggle = () => {
    setOn(props.channel, !on());
    if (!on()) return;
    if (p().volume <= 0) setVolume(props.channel, props.channel === 'sfx' ? 0.5 : 0.25);
    sfx('toggle'); // after switching on: the effects can be heard again
  };
  // The effects' volume is heard while it changes: a sound at the new volume as the slider moves (at most every 120 ms,
  // so a drag does not rattle) and once more where it is let go. The music's is heard in the music itself.
  let last = 0;
  const preview = (end = false) => {
    if (props.channel !== 'sfx') return;
    const now = performance.now();
    if (now - last < (end ? 60 : 120)) return;
    last = now;
    sfx('pickup');
  };
  return (
    <div class="volume-row" classList={{ off: !on() }}>
      <button type="button" class="volume-switch" data-sfx="none" aria-pressed={!on()}
        aria-label={t(on() ? 'mute' : 'unmute', { what: props.label })} title={t(on() ? 'mute' : 'unmute', { what: props.label })} onClick={toggle}>
        <Icon name={on() ? props.icon : 'volume-x'} />
      </button>
      <span class="volume-name">{props.label}</span>
      <input type="range" min="0" max="100" step="5" value={Math.round(p().volume * 100)} aria-label={t('volume', { what: props.label })}
        aria-valuetext={`${Math.round(p().volume * 100)} %`}
        onInput={(e) => { setVolume(props.channel, Number(e.currentTarget.value) / 100); preview(); }}
        onChange={() => preview(true)} />
      <output class="volume-value">{on() ? `${Math.round(p().volume * 100)} %` : '–'}</output>
    </div>
  );
}

export function SettingsPage() {
  usePageClass('settings', t('title'));
  const cameFrom = useCameFrom();
  const [error, setError] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const act = async (f: () => Promise<boolean>) => {
    setBusy(true);
    setError(!(await f()));
    setBusy(false);
  };
  const linked = () => new Set((identities() ?? []).map((i) => i.provider));
  const unlinked = (): Provider[] => providers().filter((p) => !linked().has(p));
  const order = (p: Provider) => PROVIDERS.indexOf(p);

  return (
    <>
      <header>
        <BackLink href="/" label={t('back')} />
        <h1>{t('title')}</h1>
        <span class="head-spacer" aria-hidden="true" />
      </header>
      <main>
        <SignInNotice />
        <Show when={signInEnabled()}>
          <section class="panel" aria-labelledby="account-title">
            <h2 id="account-title"><Icon name="cloud" /> <span>{t('account')}</span></h2>
            <Show when={signedIn()} fallback={
              <>
                <p class="muted">{t('outText')}</p>
                <SignInButtons returnTo="/settings" />
              </>
            }>
              <h3>{t('signedInWith')}</h3>
              <ul class="identities">
                <For each={[...(identities() ?? [])].sort((a, b) => order(a.provider) - order(b.provider))}>
                  {(id) => (
                    <li>
                      <svg class="logo" aria-hidden="true"><use href={`/icons.svg#logo-${id.provider}`} /></svg>
                      <span class="who">
                        <b>{providerName(id.provider)}</b>
                        <span class="muted small">{[id.name, id.email].filter(Boolean).join(' · ')}</span>
                      </span>
                      <Show when={(identities() ?? []).length > 1}>
                        <button type="button" disabled={busy()} aria-label={t('removeLabel', { p: providerName(id.provider) })}
                          onClick={() => act(() => unlink(id.provider))}>{t('remove')}</button>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
              <p class={`sync-status ${sync().status}`} role="status">
                <Switch fallback={t('sync.' + sync().status)}>
                  <Match when={sync().status === 'ok' || (sync().status === 'idle' && sync().at)}>{t('sync.ok', { when: when(sync().at) })}</Match>
                </Switch>
              </p>
              <Show when={unlinked().length}>
                <h3>{t('linkTitle')}</h3>
                <p class="muted small">{t('linkText')}</p>
                <SignInButtons only={unlinked()} link returnTo="/settings" />
              </Show>
              <div class="account-actions">
                <div>
                  <button type="button" disabled={busy()} onClick={() => act(signOut)}><Icon name="log-out" /> <span>{t('signOut')}</span></button>
                  <p class="muted small">{t('signOutText')}</p>
                </div>
                <button type="button" class="danger" disabled={busy()}
                  onClick={() => { if (confirm(t('deleteConfirm'))) void act(deleteAccount); }}>
                  <Icon name="trash-2" /> <span>{t('delete')}</span>
                </button>
              </div>
            </Show>
            <Show when={error()}><p class="error" role="alert">{t('failed')}</p></Show>
          </section>
        </Show>
        <Show when={signedIn()}>
          <section class="panel" aria-labelledby="leaderboard-title">
            <h2 id="leaderboard-title"><Icon name="podium" /> <span>{t('leaderboard')}</span></h2>
            <p class="muted small">{t('usernameText')}</p>
            <UsernameForm removable />
            <p><A href="/leaderboard" state={cameFrom()}>{t('openLeaderboard')}</A></p>
          </section>
        </Show>
        <section class="panel" aria-labelledby="sound-title">
          <h2 id="sound-title"><Icon name="volume-2" /> <span>{t('sound')}</span></h2>
          <VolumeRow channel="sfx" icon="volume-2" label={t('sfx')} />
          <VolumeRow channel="music" icon="music" label={t('music')} />
          <p class="muted small">{t('soundCredits')}</p>
        </section>
        <section class="panel" aria-labelledby="appearance-title">
          <h2 id="appearance-title"><Icon name="sun-moon" /> <span>{t('appearance')}</span></h2>
          <div class="seg" role="radiogroup" aria-labelledby="appearance-title">
            <For each={[{ code: null, name: t('themeDevice') }, { code: 'light', name: t('themeLight') }, { code: 'dark', name: t('themeDark') }] as { code: Theme | null; name: string }[]}>
              {(o) => (
                <button type="button" role="radio" aria-checked={chosenTheme() === o.code ? 'true' : 'false'}
                  onClick={() => setTheme(o.code)}>{o.name}</button>
              )}
            </For>
          </div>
          <h3 id="holidays-title">{t('holidays')}</h3>
          <div class="seg" role="radiogroup" aria-labelledby="holidays-title">
            <button type="button" role="radio" aria-checked={holidaysOn() ? 'true' : 'false'} onClick={() => setHolidaysOn(true)}>{t('on')}</button>
            <button type="button" role="radio" aria-checked={holidaysOn() ? 'false' : 'true'} onClick={() => setHolidaysOn(false)}>{t('off')}</button>
          </div>
          <p class="muted small">{t('holidaysText')}</p>
          <Show when={testing()}>
            <label class="holiday-preview">
              <span>{t('preview')}</span>
              <select aria-label={t('preview')} onChange={(e) => previewHoliday((e.currentTarget.value || null) as Preview | null)}>
                <option value="" selected={previewShown() === null}>{t('previewNone')}</option>
                <For each={[...HOLIDAYS.flatMap((h) => (h === 'christmas' ? ['christmas', 'christmaseve'] : [h]))] as Preview[]}>
                  {(p) => (
                    <option value={p} selected={previewShown() === p}>
                      {HOLIDAY_ICON[p === 'christmaseve' ? 'christmas' : p]} {p === 'christmas' ? t('previewAdvent') : p === 'christmaseve' ? t('previewEve') : tr('holiday.', p)}
                    </option>
                  )}
                </For>
              </select>
            </label>
            <p class="muted small">{t('previewText')}</p>
          </Show>
        </section>
        <section class="panel" aria-labelledby="wardrobe-title">
          <h2 id="wardrobe-title"><Icon name="shirt" /> <span>{t('wardrobe')}</span></h2>
          <p class="muted small">{t('wardrobeText')}</p>
          <Wardrobe />
        </section>
        <section class="panel" aria-labelledby="language-title">
          <h2 id="language-title"><Icon name="languages" /> <span>{t('language')}</span></h2>
          <div class="seg" role="radiogroup" aria-labelledby="language-title">
            <For each={[{ code: null, name: t('langDevice') }, ...LANGUAGES]}>
              {(l) => (
                <button type="button" role="radio" aria-checked={chosenLang() === l.code ? 'true' : 'false'}
                  lang={l.code ?? undefined} onClick={() => { if (chosenLang() !== l.code) setLang(l.code); }}>{l.name}</button>
              )}
            </For>
          </div>
        </section>
      </main>
    </>
  );
}

import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { AccountPrompt, HeadLinks, SignInNotice, UsernamePrompt } from '../shared/account-ui';
import { HolidayGreeting } from '../shared/Festive';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { InstallHint } from '../shared/InstallHint';
import { usePageClass } from '../shared/page';
import { UpdateNotice } from '../shared/UpdateNotice';
import { deployedVersion } from '../shared/versions';

/** The project on GitHub: its releases (every change, from the changesets) and its code. */
export const REPO = 'https://github.com/MaSch0212/games';

/** The screens where the games are a compact list, each with its square picture: a phone, upright or on its side. */
const COMPACT = '(max-width: 600px), (max-height: 500px)';
type Game = { id: string; title: string; description?: string; path: string; icon?: string; cover?: string; square?: string; beta?: boolean; i18n?: Record<string, { title?: string; description?: string }> };

const { lang, t } = createI18n({
  en: {
    title: 'Games', sub: 'Pick a game to play.', err: 'Could not load games.json ({msg}).', beta: 'Beta', betaTitle: 'Still in the works: levels and features may change',
    releases: 'Release notes', releasesTitle: 'Every change of every version, on GitHub. This server runs version {v}: a newer one is out there? Ask whoever runs it to update.', source: 'GitHub', sourceTitle: 'The source code of the games, on GitHub',
  },
  de: {
    title: 'Spiele', sub: 'Wähle ein Spiel.', err: 'games.json konnte nicht geladen werden ({msg}).', beta: 'Beta', betaTitle: 'Noch in Arbeit: Level und Funktionen können sich ändern',
    releases: 'Versionshinweise', releasesTitle: 'Jede Änderung jeder Version, auf GitHub. Dieser Server hat Version {v}: Gibt es eine neuere? Bitte den Betreiber, sie zu installieren.', source: 'GitHub', sourceTitle: 'Der Quellcode der Spiele, auf GitHub',
  },
});

export function HomePage() {
  usePageClass('home', t('title'));
  const [games] = createResource(async (): Promise<Game[]> => {
    const res = await fetch('/games.json');
    if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
    return res.json();
  });
  return (
    <main>
      <div class="home-head">
        <h1><Icon name="gamepad-2" /> <span>{t('title')}</span></h1>
        <HeadLinks />
      </div>
      <p class="sub">{t('sub')}</p>
      <HolidayGreeting />
      <SignInNotice />
      <UpdateNotice />
      <InstallHint />
      <AccountPrompt />
      <UsernamePrompt />
      <Show when={!games.error} fallback={<p id="error">{t('err', { msg: (games.error as Error).message })}</p>}>
        <div id="grid">
          <For each={games()}>
            {(g, i) => (
              <A class="card" classList={{ 'has-cover': !!g.cover }} href={g.path} style={{ '--i': i() }}>
                <Show when={g.cover} fallback={<div class="icon"><Icon name={g.icon ?? 'gamepad-2'} /></div>}>
                  <div class="cover">
                    {/* a phone: the small square picture of the compact list (home.css, the same media) */}
                    <picture>
                      <Show when={g.square}><source media={COMPACT} srcset={g.square} width="360" height="360" /></Show>
                      <img src={g.cover} alt="" width="1200" height="675" />
                    </picture>
                  </div>
                </Show>
                {/* a game still in the works: a ribbon over the corner of the card */}
                <Show when={g.beta}><span class="beta-ribbon" title={t('betaTitle')}>{t('beta')}</span></Show>
                <h2><Show when={g.cover}><Icon name={g.icon ?? 'gamepad-2'} /> </Show>{g.i18n?.[lang]?.title ?? g.title}</h2>
                <p>{g.i18n?.[lang]?.description ?? g.description}</p>
              </A>
            )}
          </For>
        </div>
      </Show>
      {/* the full release notes and the code, in a new tab (What's new shows only the big things); the version the server
          runs, so a player can tell whether their host is behind */}
      <nav class="home-links">
        <a href={`${REPO}/releases`} target="_blank" rel="noopener" title={t('releasesTitle', { v: deployedVersion() })}>
          <Icon name="scroll-text" /> {t('releases')} <span class="home-version">v{deployedVersion()}</span>
        </a>
        <a href={REPO} target="_blank" rel="noopener" title={t('sourceTitle')}><Icon name="logo-github" /> {t('source')}</a>
      </nav>
    </main>
  );
}

// What's new: after an update, the announcements this browser has not seen (shared/news.ts), one card each in one
// dialog, newest first, with a bookmark per announcement when there are several (shared/Carousel.tsx). Only on the home
// page and the games' overviews, never in the middle of a level, and after the first start's sound setup and the
// beta notice. Closing it marks every announcement it showed as seen and does what the
// player left ticked on them (an announcement's option). Mounted once, in the router's root (App.tsx).
import { useLocation, useNavigate } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { betaNoticeOpen } from './BetaNotice';
import { Carousel } from './Carousel';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { type Lang, markNewsSeen, type News, unseenNews } from './news';
import { soundSetupOpen } from './SoundSetup';
import { localDate, releasedAfter, serverVersions } from './versions';

const { lang, t } = createI18n({
  en: { title: "What's new", ok: 'Got it' },
  de: { title: 'Was ist neu', ok: 'Verstanden' },
});

/** The announcements' language: the app's, English for any other */
const L: Lang = lang === 'de' ? 'de' : 'en';

/** The pages it may show on: the home page and each game's overview. */
export const NEWS_PAGES = ['/', '/crates', '/bubbles', '/hive'];


export function WhatsNew() {
  const location = useLocation();
  const navigate = useNavigate();
  const [news, setNews] = createSignal<News[]>(unseenNews());
  const shown = () => news().length > 0 && NEWS_PAGES.includes(location.pathname)
    && !soundSetupOpen() && !betaNoticeOpen();
  // what is ticked on each announcement's option (as the announcement has it until the player changes it)
  const [ticked, setTicked] = createSignal<Record<string, boolean>>({});
  const isTicked = (n: News) => ticked()[n.id] ?? !!n.option?.checked;
  const close = () => {
    const shownNow = news();
    markNewsSeen(shownNow.map((n) => n.id));
    setNews([]);
    for (const n of shownNow) if (n.option && isTicked(n)) n.option.apply();
  };
  return (
    <Show when={shown()}>
      <div class="overlay whats-new" role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
        <div class="dialog">
          <h2 id="whats-new-title"><Icon name="sparkles" /> {t('title')}</h2>
          <Carousel doneLabel={t('ok')} onDone={close} onClose={close} slides={news().map((n) => ({
            section: n.title[L],
            body: () => (
              <>
                <Show when={n.image}>{(src) => <img class="news-image" src={src()} alt="" width="1200" height="675" />}</Show>
                <h3><Icon name={n.icon} /> {n.title[L]}</h3>
                {/* the day the version that brought it first started on the server, in the player's time zone */}
                <Show when={releasedAfter(n.after, serverVersions()?.versions ?? [])}>
                  {(at) => <time class="news-date" dateTime={at()}>{localDate(at(), lang)}</time>}
                </Show>
                <p>{n.text[L]}</p>
                <Show when={n.points?.[L]}>{(points) => <ul class="news-points">{points().map((p) => <li>{p}</li>)}</ul>}</Show>
                <Show when={(n.note?.when?.() ?? true) && n.note}>
                  {(note) => <p class="news-note"><Icon name={note().icon} /><span><b>{note().title[L]}</b> {note().text[L]}</span></p>}
                </Show>
                <Show when={n.option}>
                  {(option) => (
                    <label class="news-option">
                      <input type="checkbox" checked={isTicked(n)} onChange={(e) => setTicked({ ...ticked(), [n.id]: e.currentTarget.checked })} />
                      <span><b>{option().label[L]}</b><Show when={option().hint?.[L]}>{(hint) => <small>{hint()}</small>}</Show></span>
                    </label>
                  )}
                </Show>
                <Show when={n.link}>
                  {(link) => (
                    <button type="button" class="news-go" onClick={() => { close(); navigate(link().href); }}>
                      <Icon name="play" /> {link().label[L]}
                    </button>
                  )}
                </Show>
              </>
            ),
          }))} />
        </div>
      </div>
    </Show>
  );
}

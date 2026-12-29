// What's new: after an update, the announcements this browser has not seen (shared/news.ts), one card each in one
// dialog, newest first, with Back and Next when there are several (the arrow keys and a swipe turn them too). Only on the
// home page and the games' overviews, never in the middle of a level, and after the first start's sound setup and the
// beta notice. Closing it marks every announcement it showed as seen and does what the
// player left ticked on them (an announcement's option). Mounted once, in the router's root (App.tsx).
import { useLocation, useNavigate } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, Match, on, onCleanup, onMount, Show, Switch } from 'solid-js';
import { sfx } from './audio';
import { betaNoticeOpen } from './BetaNotice';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { layout } from './layout';
import { type Lang, markNewsSeen, NEWS, type News, unseenNews } from './news';
import { SoundPicture } from './SoundPicture';
import { soundSetupOpen } from './SoundSetup';
import { theme } from './theme';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { onTop } from './ui/overlay';
import { Pim } from './ui/Pim';
import { localDate, releasedAfter, serverVersions } from './versions';
import { VolumeRow } from './VolumeRow';
import './whats-new.css';

const { lang, t } = createI18n({
  en: { title: "What's new", ok: 'Got it', back: 'Back', next: 'Next', at: '{n} of {m}', sfx: 'Sound effects', music: 'Music' },
  de: { title: 'Was ist neu', ok: 'Verstanden', back: 'Zurück', next: 'Weiter', at: '{n} von {m}', sfx: 'Soundeffekte', music: 'Musik' },
});

/** The announcements' language: the app's, English for any other */
const L: Lang = lang === 'de' ? 'de' : 'en';

/** The pages it may show on: the home page and each game's overview. */
export const NEWS_PAGES = ['/', '/crates', '/bubbles', '/hive', '/jewels', '/escape', '/marbles'];

export function WhatsNew() {
  const location = useLocation();
  const navigate = useNavigate();
  const [news, setNews] = createSignal<News[]>(unseenNews());
  const shown = () => news().length > 0 && NEWS_PAGES.includes(location.pathname)
    && !soundSetupOpen() && !betaNoticeOpen();
  // the server may say only after the start that something an announcement waits for is there: with others open already it
  // comes after them, so the card being read stays where it is
  createEffect(on(() => NEWS.filter((n) => n.waits?.()).length, () => {
    const all = unseenNews(), open = shown() ? news() : [];
    setNews([...open, ...all.filter((n) => !open.some((o) => o.id === n.id))]);
  }, { defer: true }));
  const close = (ticked: News[]) => {
    markNewsSeen(news().map((n) => n.id));
    setNews([]);
    for (const n of ticked) n.option?.apply();
  };
  // not where the page is already: a second step to the same view would leave Back and Done without effect
  const go = (href: string) => { if (href !== location.pathname + location.search + location.hash) navigate(href); };
  return <Show when={shown()}><NewsDialog news={news()} onClose={close} onGo={go} /></Show>;
}

/** The dialog itself. `onClose` gets the announcements whose option is ticked; `onGo`: a card's button, after closing. */
export function NewsDialog(props: { news: News[]; onClose: (ticked: News[]) => void; onGo: (href: string) => void }) {
  const [i, setI] = createSignal(0);
  // more may come at its end while it is open; as it closes, the last ones stay
  const list = createMemo<News[]>((last) => (props.news.length ? props.news : last), props.news), n = () => list().length;
  const card = () => list()[i()]!;
  // what is ticked on each announcement's option (as the announcement has it until the player changes it)
  const [ticked, setTicked] = createSignal<Record<string, boolean>>({});
  const isTicked = (a: News) => ticked()[a.id] ?? !!a.option?.checked;
  const close = () => props.onClose(list().filter((a) => a.option && isTicked(a)));
  let main!: HTMLElement, body!: HTMLDivElement;
  const scroller = () => body.closest<HTMLElement>('.ui-dialog-text');
  /** A card on (1) or back (-1). */
  const turn = (d: 1 | -1) => {
    const to = i() + d;
    if (to < 0 || to >= n()) return false;
    setI(to);
    if (to === 0) main.focus({ preventScroll: true }); // Back is off now and would lose the focus
    return true;
  };
  createEffect(on(i, () => { const s = scroller(); if (s) s.scrollTop = 0; }, { defer: true }));
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !onTop('.whats-new') || onSlider(e)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); if (turn(e.key === 'ArrowRight' ? 1 : -1)) sfx('tap'); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const s = scroller(); if (s) s.scrollTop += e.key === 'ArrowDown' ? 60 : -60; }
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => window.removeEventListener('keydown', onKey));
  });
  /** On a volume's slider the arrow keys and a drag are for it. */
  const onSlider = (e: Event) => e.target instanceof Element && !!e.target.closest('.ui-slider');
  let down: { x: number; y: number } | null = null;
  const swipe = (e: PointerEvent) => {
    const dx = down ? e.clientX - down.x : 0, dy = down ? e.clientY - down.y : 0;
    down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 2 * Math.abs(dy) && turn(dx < 0 ? 1 : -1)) sfx('tap');
  };

  /** What a card says. */
  const Words = (p: { a: News }) => (
    <>
      <h3>{p.a.title[L]}</h3>
      {/* the day the version that brought it first started on the server, in the player's time zone */}
      <Show when={releasedAfter(p.a.after, serverVersions()?.versions ?? [])}>
        {(at) => <time class="news-date" dateTime={at()}>{localDate(at(), lang)}</time>}
      </Show>
      <p>{p.a.text[L]}</p>
      <Show when={p.a.sound}>
        <div class="news-sound">
          <VolumeRow channel="sfx" icon="volume-2" label={t('sfx')} />
          <VolumeRow channel="music" icon="music" label={t('music')} />
        </div>
      </Show>
      <Show when={p.a.points?.[L]}>
        {(points) => <ul class="news-points"><For each={points()}>{(p) => <li><Icon name="check" class="ui-i" /><span>{p}</span></li>}</For></ul>}
      </Show>
      <Show when={p.a.note?.when() && p.a.note}>
        {(note) => <p class="news-note"><Icon name={note().icon ?? 'info'} class="ui-i" /><span><Show when={note().lead?.[L]}>{(lead) => <><b>{lead()}</b>{' '}</>}</Show>{note().text[L]}</span></p>}
      </Show>
      <Show when={p.a.option}>
        {(option) => (
          <label class="news-option">
            <span class="news-box">
              <input type="checkbox" checked={isTicked(p.a)} onChange={(e) => setTicked({ ...ticked(), [p.a.id]: e.currentTarget.checked })} />
              <Icon name="check" class="ui-i" />
            </span>
            <span class="news-option-text"><b>{option().label[L]}</b><Show when={option().hint?.[L]}>{(hint) => <small>{hint()}</small>}</Show></span>
          </label>
        )}
      </Show>
      <Show when={p.a.link}>
        {(link) => <Button class="news-go" icon={link().icon ?? 'play'} sfx="open" onClick={() => { const to = link(); close(); if (to.run) to.run(); else props.onGo(to.href); }}>{link().label[L]}</Button>}
      </Show>
    </>
  );

  return (
    <Dialog class={`whats-new ${n() > 1 ? 'whats-new-many' : ''}`} label={t('title')} text="start" onClose={close}
      title={<><Icon name="sparkles" class="ui-i" /><span class="news-title">{t('title')}</span><Show when={n() > 1}><span class="news-at">{t('at', { n: i() + 1, m: n() })}</span></Show></>}
      picture={(
        <>
          <Switch fallback={<span class="news-plate"><Icon name={card().icon} class="ui-i" /></span>}>
            <Match when={card().image}>{(src) => <img class="news-image" src={src()} alt="" width="1200" height="675" />}</Match>
            <Match when={card().scene === 'sound'}><SoundPicture /></Match>
            <Match when={card().covers}>{(games) => (
              <span class="news-fan" aria-hidden="true">
                <For each={games()}>{(id) => <img src={`/covers/${id}${theme() === 'light' ? '-light' : ''}.webp`} alt="" width="1200" height="675" />}</For>
                <Pim size={layout().startsWith('phone') ? 78 : 118} mood="happy" />
              </span>
            )}</Match>
          </Switch>
          {/* unseen, all of them on top of each other: so the dialog is as high as its largest card needs, whichever is shown */}
          <Show when={n() > 1}>
            <div class="news-room" aria-hidden="true" inert><For each={list()}>{(a) => <div><Show when={a.image || a.covers || a.scene}><span class={a.scene ? 'sound-picture' : a.covers ? 'news-fan' : 'news-image'} /></Show><div class="news-card"><Words a={a} /></div></div>}</For></div>
          </Show>
        </>
      )}
      actions={(
        <>
          <Show when={n() > 1}>
            <Button class="news-back" icon="chevron-left" label={t('back')} disabled={i() === 0} onClick={() => turn(-1)} />
            <span class="news-dots" aria-hidden="true"><For each={list()}>{(_, k) => <i classList={{ on: k() === i() }} />}</For></span>
          </Show>
          <Button class="news-next" kind="gold" ref={(el) => { main = el; el.dataset.autofocus = ''; }} sfx={i() === n() - 1 ? 'close' : undefined}
            onClick={() => { if (!turn(1)) close(); }}>
            <Show when={i() < n() - 1} fallback={t('ok')}>{t('next')}<Icon name="chevron-right" class="ui-i" /></Show>
          </Button>
        </>
      )}>
      <div ref={body} class="news-card" aria-live="polite" onPointerDown={(e) => { if (e.pointerType !== 'mouse' && !onSlider(e)) down = { x: e.clientX, y: e.clientY }; }} onPointerUp={swipe} onPointerCancel={() => { down = null; }}>
        <Show when={card()} keyed>
          {(a) => <Words a={a} />}
        </Show>
      </div>
    </Dialog>
  );
}

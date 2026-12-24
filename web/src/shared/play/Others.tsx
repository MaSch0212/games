// How others did on a level: their place in one line, and the list behind it. From the server
// (GET /api/<game>/levels/<id>/results): players with a username only, under that name alone.
import { createSignal, For, onMount, Show } from 'solid-js';
import { BackArrow } from '../page/BackButton';
import { Icon } from '../Icon';
import { signedIn } from '../account';
import { createI18n } from '../i18n';
import { Loading, Skeleton } from '../ui/Loading';
import { useOverlay } from '../ui/overlay';
import { Badges, Stars } from '../ui/Signs';
import { StateCard } from '../ui/StateCard';
import './others.css';

const { t, lang } = createI18n({
  en: {
    title: 'How others did', place: '{rank} of {n}', solved1: '1 has solved it', solved: '{n} have solved it', none: 'Nobody has solved it yet', offline: 'No connection', error: 'Didn’t load',
    failed: 'The results didn’t load', again: 'Try again', you: 'You', back: 'Back', loading: 'Loading the results', late: 'Later than on its day', first: 'You can be the first.',
  },
  de: {
    title: 'Andere Spieler', place: '{rank} von {n}', solved1: '1 hat es gelöst', solved: '{n} haben es gelöst', none: 'Noch von niemandem gelöst', offline: 'Keine Verbindung', error: 'Nicht geladen',
    failed: 'Die Ergebnisse wurden nicht geladen', again: 'Erneut versuchen', you: 'Du', back: 'Zurück', loading: 'Ergebnisse werden geladen', late: 'Später als an seinem Tag', first: 'Du kannst die erste Person sein.',
  },
});
export const othersTitle = () => t('title');

/** How one player solved it; a game fills in what it counts. */
export type Result = {
  rank: number; username: string; stars: number;
  moves?: number; points?: number; mistakes?: number; seconds?: number;
  flawless?: boolean; optimal?: boolean; swift?: boolean; assisted?: boolean; onTime?: boolean; me?: boolean;
};
type Results = { par: number; solved: number; entries: Result[]; me: Result | null };

/** `result`: what counts, in words ("64 moves"); `badges`: the names of the game's two badges. */
export type OthersWords = { result: (r: Result) => string; badges?: [string, string] };
export type Others = {
  words: OthersWords;
  load: () => Promise<void>;
  /** `load` right after a win: with the player's own result in it. */
  loadWon: () => Promise<void>;
  results: () => Results | null;
  /** offline: the server was not reached; error: it was, but had no results to give */
  failed: () => false | 'offline' | 'error';
};

const SYNC_MS = 4000; // so long the results of a win wait for it to reach the server

/**
 * The results behind `url` (null: this level has none). `load` is called when they are about to be shown. `sync`: the
 * game's (its state/sync.ts), which brings a win to the server.
 */
export function useOthers(url: () => string | null, words: OthersWords, sync?: { now: () => Promise<void> }): Others {
  const [results, setResults] = createSignal<Results | null>(null), [failed, setFailed] = createSignal<false | 'offline' | 'error'>(false);
  let asked = 0;
  let waiting: Promise<void> | null = null; // for a win to reach the server
  const fetchThem = async () => {
    const at = url(), mine = ++asked;
    if (!at) return;
    const res = await fetch(at, { cache: 'no-store' }).catch(() => null);
    const body = res?.ok ? await res.json().catch(() => null) : null;
    if (mine !== asked) return;
    const there = Array.isArray(body?.entries);
    setResults(there ? body : null);
    setFailed(there ? false : res ? 'error' : 'offline');
  };
  const load = () => waiting ?? fetchThem();
  const loadWon = () => {
    if (!sync || !signedIn()) return load(); // nothing is on its way
    asked++; setResults(null); setFailed(false); // those from before the win, also ones still on their way
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slow = new Promise<void>((done) => { timer = setTimeout(done, SYNC_MS); });
    const mine: Promise<void> = Promise.race([sync.now().catch(() => {}), slow]).then(() => {
      clearTimeout(timer);
      if (waiting !== mine) return; // a newer win waits
      waiting = null;
      return fetchThem();
    });
    waiting = mine;
    return mine;
  };
  return { words, load, loadWon, results, failed };
}

/** 1st, 2nd, 3rd, 4th … 11th … 21st */
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
export const place = (n: number) => (lang === 'de' ? `${n}.` : ordinal(n));

/** What the line says: your place, how many solved it, or why that is missing; empty while it is not known. */
export function othersLine(o: Others): string {
  const failed = o.failed();
  if (failed) return t(failed);
  const r = o.results();
  if (!r) return '';
  if (r.me) return t('place', { rank: place(r.me.rank), n: r.solved });
  return r.solved === 0 ? t('none') : r.solved === 1 ? t('solved1') : t('solved', { n: r.solved });
}

function Row(props: { r: Result; words: OthersWords; daily: boolean }) {
  return (
    <li class="ui-others-row" data-top={props.r.rank <= 3 ? '' : undefined} classList={{ 'ui-on': !!props.r.me }}>
      <span class="ui-others-rank">{props.r.rank}</span>
      <span class="ui-others-name">{props.r.me ? t('you') : props.r.username}</span>
      <Show when={props.daily && !props.r.onTime}><Icon name="clock" class="ui-i ui-others-late" label={t('late')} /></Show>
      <span class="ui-others-result">{props.words.result(props.r)}</span>
      <Badges size={18} first={props.r.flawless ? props.words.badges?.[0] : undefined} second={props.r.optimal || props.r.swift ? props.words.badges?.[1] : undefined} />
      <Stars n={props.r.stars} tip={props.r.assisted} size={17} />
    </li>
  );
}

/** The list, in the place of what opened it; the arrow and Escape lead back. */
export function OthersList(props: { others: Others; level: string; onBack: () => void }) {
  let el!: HTMLDivElement;
  useOverlay({ el: () => el, onClose: () => props.onBack(), focus: 'self' });
  const all = () => { const r = props.others.results(); return r ? [...r.entries, ...(r.me && !r.entries.some((e) => e.me) ? [r.me] : [])] : []; };
  const count = () => { const r = props.others.results(); return r ? (r.solved === 1 ? t('solved1') : t('solved', { n: r.solved })) : ''; };
  const daily = () => all().some((r) => r.onTime);
  onMount(() => { if (!props.others.results()) void props.others.load(); });
  return (
    <div class="ui-others" ref={el} tabIndex={-1} role="group" aria-label={t('title')}>
      <div class="ui-others-head">
        <BackArrow label={t('back')} onClick={() => props.onBack()} />
        <div><strong>{t('title')}</strong><span>{[props.level, count()].filter(Boolean).join(' · ')}</span></div>
      </div>
      <Show when={!props.others.failed()} fallback={<StateCard mood="shocked" failed title={t('failed')} action={{ name: t('again'), icon: 'rotate-ccw', kind: 'raised', onClick: () => void props.others.load() }} />}>
        <Loading when={!props.others.results()} label={t('loading')} shapes={<Skeleton height={220} />}>
          <Show when={all().length} fallback={<StateCard mood="looking" title={t('none')} text={t('first')} />}>
            <ol class="ui-others-list"><For each={all()}>{(r) => <Row r={r} words={props.others.words} daily={daily()} />}</For></ol>
          </Show>
        </Loading>
      </Show>
    </div>
  );
}

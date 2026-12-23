// Who else plays today's challenge: the best result first, among the same the most days in a row, then those whose days in a
// row wait for today's (GET /api/daily/<date>/players, /api/<game>/daily/<date>/players). Players with a username only.
// The player's own row stays at the bottom until today's is solved; then it is in its place, or below when that is
// further down than the rows shown.
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { signInEnabled, sync, username } from '../account';
import { noteServerTime } from '../clock';
import { Icon } from '../Icon';
import { layout, type Layout } from '../layout';
import type { Result } from '../play/Others';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Loading, Skeleton } from '../ui/Loading';
import { Pim } from '../ui/Pim';
import { Badges, Stars } from '../ui/Signs';
import { inARow, t } from './daily-strings';
import type { HubGame } from './game';
import './players.css';

export type Player = Result & { days: number; waiting?: boolean };
type Answer = { date: string; solved: number; count: number; entries: Player[]; me: Player | null };
export type Players = { answer: () => Answer | null; failed: () => boolean; load: () => void };

/** The last answers, by address and player: coming back shows them at once, while the server is asked again. */
const known = new Map<string, Answer>();

/** Asked again when the player's progress has reached the server, on a new day, and when the connection is back. `url` null: nothing to ask for. */
export function usePlayers(url: () => string | null): Players {
  const key = () => `${url()}|${username() ?? ''}`;
  const [answer, setAnswer] = createSignal<Answer | null>(null), [failed, setFailed] = createSignal(false);
  let asked = 0;
  const load = async () => {
    const at = url(), as = key(), mine = ++asked;
    if (!at) return;
    try {
      const sent = Date.now();
      const res = await fetch(at, { cache: 'no-store' });
      noteServerTime(res, sent);
      const body = res.ok ? await res.json() : null;
      if (!Array.isArray(body?.entries)) throw new Error('no players');
      if (mine !== asked) return;
      known.set(as, body);
      setAnswer(body); setFailed(false);
    } catch { if (mine === asked) setFailed(true); }
  };
  createEffect(on(key, (k) => { setAnswer(known.get(k) ?? null); setFailed(false); }));
  createEffect(on([key, () => sync().at], () => void load()));
  const again = () => { if (!document.hidden) void load(); };
  addEventListener('online', again); document.addEventListener('visibilitychange', again);
  onCleanup(() => { asked++; removeEventListener('online', again); document.removeEventListener('visibilitychange', again); });
  return { answer, failed, load: () => void load() };
}

export type PlayersWords = { result: (r: Result, long: boolean) => string; badges: HubGame['badges'] };

const Flame = (props: { days: number }) => (
  <span class="ui-players-days" title={inARow(props.days)}><Icon name="flame" class="ui-i" label={inARow(props.days)} />{props.days}</span>
);

/** The first of these that fits on one line, else the last: a sentence, and shorter words for the same. */
function OneLine(props: { texts: string[] }) {
  let el!: HTMLSpanElement;
  const [at, setAt] = createSignal(0);
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ctx = document.createElement('canvas').getContext('2d');
    const fit = () => {
      if (!ctx) return;
      ctx.font = getComputedStyle(el).font;
      const i = props.texts.findIndex((x) => ctx.measureText(x).width <= el.clientWidth);
      setAt(i < 0 ? props.texts.length - 1 : i);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    createEffect(on(() => props.texts, fit));
    onCleanup(() => ro.disconnect());
  });
  return <span ref={el}>{props.texts[Math.min(at(), props.texts.length - 1)]}</span>;
}

function Row(props: { p: Player; words: PlayersWords; long?: boolean; below?: boolean }) {
  const p = () => props.p;
  return (
    <li class="ui-players-row" classList={{ 'ui-players-below': props.below, 'ui-on': !!p().me, 'ui-players-waiting': !!p().waiting }}>
      <span class="ui-players-rank">{p().waiting ? '–' : p().rank}</span>
      <span class="ui-players-name">{p().me ? t('you') : p().username}</span>
      <Show when={!p().waiting} fallback={<span class="ui-players-not">{t('notYet')}</span>}>
        <span class="ui-players-stars"><Stars n={p().stars} tip={p().assisted} size={14} /></span>
        <span class="ui-players-badges"><Badges size={18} first={p().flawless ? props.words.badges.first : undefined} second={p().optimal || p().swift ? props.words.badges.second : undefined} /></span>
        <span class="ui-players-result">{props.words.result(p(), !!props.long)}</span>
      </Show>
      <Flame days={p().days} />
    </li>
  );
}

const ROWS: Record<Layout, number> = { phone: 3, 'phone-side': 3, tablet: 3, 'tablet-side': 5, desktop: 6 };

/** `solved`: whether today's is solved on this device; `days`: the player's days in a row; `offline`: the page has no connection. */
export function PlayersCard(props: { players: Players; words: PlayersWords; solved: boolean; days: number; offline?: boolean; onRetry: () => void }) {
  const [open, setOpen] = createSignal(false);
  const answer = () => props.players.answer();
  const me = () => { const m = answer()?.me; return m && !m.waiting ? { ...m, me: true } : null; };
  const solved = () => props.solved || !!me();
  // a row that waits is the player's own at the bottom, which says more
  const list = createMemo(() => (answer()?.entries ?? []).filter((e) => !(e.me && e.waiting)));
  const shown = () => list().slice(0, ROWS[layout()]);
  const below = () => { const m = me(); return m && !shown().some((e) => e.me) ? m : null; };
  // an old answer is no list of today's players any more
  const missing = () => !!props.offline || props.players.failed();
  const phone = () => layout() === 'phone' || layout() === 'phone-side';
  const more = () => !missing() && (answer()?.count ?? 0) > shown().length + (answer()?.me?.waiting ? 1 : 0);
  const say = createMemo(() => {
    if (solved()) return [`${t('solved')} · ${inARow(props.days)}`];
    if (props.days === 0) return [t('begin'), t('beginShort')];
    return [t('keep', { n: props.days + 1 }), t('keepShort', { n: props.days + 1 })];
  });
  return (
    <section class="ui-card ui-players" aria-label={t('players')}>
      <Show when={signInEnabled()}>
        <Show when={!missing()} fallback={
          <Show when={!phone() || !props.offline}>
            <div class="ui-players-gone" role="status">
              <Pim mood="looking" size={56} />
              <div><strong>{t('missing')}</strong><p>{t('missingText')}</p>
                <Show when={!props.offline}><Button icon="rotate-ccw" onClick={() => props.onRetry()}>{t('retry')}</Button></Show>
              </div>
            </div>
          </Show>
        }>
          <Show when={more()} fallback={<h2 class="ui-players-head"><span>{t('players')}</span></h2>}>
            <button type="button" class="ui-players-head" data-sfx="open" aria-haspopup="dialog" aria-label={t('allLabel', { n: answer()!.count })} onClick={() => setOpen(true)}>
              <span>{t('players')}</span><span class="ui-players-all">{t('all', { n: answer()!.count })}<Icon name="chevron-right" class="ui-i" /></span>
            </button>
          </Show>
          <div class="ui-players-room" style={{ '--rows': answer() ? undefined : ROWS[layout()] }}>
            <Loading when={!answer()} label={t('playersLoading')} shapes={<For each={Array.from({ length: ROWS[layout()] })}>{() => <span class="ui-players-row"><Skeleton height={16} /></span>}</For>}>
              <Show when={list().length} fallback={<p class="ui-players-nobody">{t('nobody')}</p>}>
                <ol class="ui-players-list"><For each={shown()}>{(p) => <Row p={p} words={props.words} />}</For><Show when={below()}>{(m) => <Row p={m()} words={props.words} below />}</Show></ol>
              </Show>
            </Loading>
          </div>
        </Show>
      </Show>
      <Show when={missing() || !me() || !signInEnabled()}>
        <div class="ui-players-me ui-pim-close">
          <Pim size={52} outfit="worn" />
          <span class="ui-players-me-text"><strong>{t('you')}</strong><OneLine texts={say()} /></span>
          <Flame days={props.days} />
        </div>
      </Show>
      <Show when={open() && answer()}>
        {(a) => {
          const all = () => { const m = a().me; return [...a().entries, ...(m && !a().entries.some((e) => e.me) ? [{ ...m, me: true }] : [])]; };
          return (
            <Dialog label={t('players')} title={t('players')} text="start" width={560} onClose={() => setOpen(false)}>
              <ol class="ui-players-list ui-players-every"><For each={all()}>{(p) => <Row p={p} words={props.words} long />}</For></ol>
              <Show when={a().count > a().entries.length}><p class="ui-players-top">{t('top', { n: a().entries.length, total: a().count })}</p></Show>
            </Dialog>
          );
        }}
      </Show>
    </section>
  );
}

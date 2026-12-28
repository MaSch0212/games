// The level is won: the same dialog in every game. Pim on top, title, stars and the badges stamped on below them (their
// place is always kept, so it gives nothing away), the numbers, one sentence about what comes next, how others did, and
// the way on. Only the confetti differs. Only its own buttons end it.
import { useNavigate } from '@solidjs/router';
import { createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { winScreenSounds } from '../audio';
import { useBack, type BackTo } from '../back';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { calm } from '../motion';
import { Slot } from '../slot';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Pim, type PimProps } from '../ui/Pim';
import { Stars } from '../ui/Signs';
import { OthersList, othersLine, othersTitle, type Others } from './Others';
import './win-dialog.css';

const { t } = createI18n({
  en: { won: 'Level won', again: 'Again', tip: 'Solved with a tip', best: 'New best!', back: 'Back: {to}', badges: 'The badges', badgesWhy: 'What the badges mean', earned: 'Earned', close: 'Close' },
  de: { won: 'Level gelöst', again: 'Nochmal', tip: 'Mit Tipp gelöst', best: 'Neuer Rekord!', back: 'Zurück: {to}', badges: 'Die Abzeichen', badgesWhy: 'Was die Abzeichen bedeuten', earned: 'Geschafft', close: 'Schließen' },
});

/** `good`: green, reached; `count`: counts up to it. */
export type WinNumber = { value: string; name: string; good?: boolean; count?: { to: number; text: (n: number) => string } };

export type BadgeRule = { name: string; text: string };

export type WinProps = {
  title: string;
  /** missing: a run without stars (Rush), which shows `big` instead */
  stars?: number;
  big?: string;
  /** solved with a tip: silver stars, no rays, no badges */
  tip?: boolean;
  /** the names of the badges this win earned */
  badges?: { first?: string; second?: string };
  /** the badges the level has and how each is earned: a tap on those stamped on shows them */
  badgeRules?: [BadgeRule, BadgeRule?];
  numbers?: WinNumber[];
  /** better than the player's best before */
  best?: boolean;
  text?: string;
  others?: Others;
  /** the level, over the list of how others did */
  level?: string;
  /** in the place of how others did (a link to the leaderboard) */
  line?: JSX.Element;
  rate?: JSX.Element;
  confetti: 'crate' | 'bubble' | 'honey' | 'jewel' | 'marble';
  pim?: Pick<PimProps, 'hat' | 'outfit'>;
  back: BackTo;
  again: () => void;
  againName?: string;
  next?: { name: string; onNext: () => void };
};

const BADGES = ['badge-check', 'badge-star'];
const BITS = [[5, 31, 11, 0], [13, 15, 8, 1], [21, 36, 9, 2], [80, 33, 11, 1], [88, 18, 8, 0], [95, 33, 9, 2], [6, 75, 11, 2], [93, 78, 8, 1]]; // left %, top (px), size, colour

function Number(props: { n: WinNumber; best?: boolean }) {
  const to = props.n.count;
  const [now, setNow] = createSignal(!to || calm() || to.to <= 1 ? props.n.value : to.text(0));
  onMount(() => { // counts up from 0, so the result feels earned
    if (!to || now() === props.n.value) return;
    const t0 = performance.now();
    let frame = 0;
    const tick = () => {
      const p = Math.max(0, Math.min(1, (performance.now() - t0) / 700));
      setNow(p < 1 ? to.text(Math.round(to.to * (1 - (1 - p) ** 3))) : props.n.value);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    onCleanup(() => cancelAnimationFrame(frame));
  });
  return (
    <div class="ui-win-number" classList={{ 'ui-win-good': props.n.good }}>
      <Show when={props.best}><span class="ui-win-best">{t('best')}</span></Show>
      <strong style={{ '--long': Math.max(1, props.n.value.length / 11) }}>{now()}</strong><span>{props.n.name}</span>
    </div>
  );
}

/** A line that leads on: how others did, or the leaderboard for a run without a level. */
export const WinLine = (props: { name: string; value: string; onClick: () => void }) => (
  <button type="button" class="ui-btn ui-raised ui-win-others" data-sfx="open" onClick={() => props.onClick()}>
    <Icon name="podium" class="ui-i" /><span>{props.name}</span><strong>{props.value}</strong><Icon name="chevron-right" class="ui-i" />
  </button>
);

export function WinDialog(props: WinProps) {
  // the same way back as the play area's: to the page the level was opened from, else to its tab of the overview
  const back = useBack(() => props.back), navigate = useNavigate();
  const goBack = (e: MouseEvent) => { back.onClick(e); if (!e.defaultPrevented) navigate(back.to().href); };
  const [list, setList] = createSignal(false), [rules, setRules] = createSignal(false);
  const mood = () => (props.stars === undefined ? (props.best ? 'gold' : 'blue') : props.stars === 3 ? 'gold' : props.stars === 2 ? 'green' : 'blue');
  const badges = () => (props.tip ? [] : [{ name: props.badges?.first, icon: 'badge-check' }, { name: props.badges?.second, icon: 'badge-star' }].filter((b) => b.name));
  const Stamps = () => <For each={badges()}>{(b) => <span class="ui-win-badge" data-badge={b.icon}><Icon name={b.icon} label={b.name} /></span>}</For>;
  onCleanup(winScreenSounds(props.stars ?? 0, badges().map((b, i) => ({ optimal: b.icon === 'badge-star', stacked: i > 0 })), calm()));
  onMount(() => void props.others?.loadWon());
  const side = () => playLayout() === 'phone-side', phone = () => playLayout() === 'phone';
  return (
    <>
      <Dialog class="ui-win" label={t('won')} mood={mood()} width={side() ? 660 : phone() ? 362 : 460}
        picture={
          <div class="ui-win-head" data-confetti={props.confetti}>
            <For each={BITS}>{([x, y, size, c], i) => <i class="ui-win-bit" data-c={c} style={{ left: `${x}%`, top: `${y}px`, '--size': `${size}px`, '--i': i() }} />}</For>
            <div class="ui-win-pim"><Pim mood="happy" motion="hop" size={side() ? 108 : phone() ? 182 : 224} {...props.pim} /></div>
            <h2 class="ui-win-title">{props.title}</h2>
            <Show when={props.stars !== undefined} fallback={<Show when={props.big}><strong class="ui-win-big">{props.big}</strong></Show>}>
              <div class="ui-win-rating" classList={{ 'ui-win-stamped': badges().length > 0 }}>
                <Show when={mood() === 'gold' && !props.tip}><span class="ui-win-rays" /></Show>
                <Stars n={props.stars!} tip={props.tip} size={side() ? 45 : phone() ? 52 : 62} />
                <div class="ui-win-badges">
                  <Show when={props.tip} fallback={
                    <Show when={props.badgeRules && badges().length} fallback={<Stamps />}>
                      <button type="button" class="ui-win-badges-why" aria-label={`${badges().map((b) => b.name).join(', ')}: ${t('badgesWhy')}`} data-sfx="open" onClick={() => setRules(true)}><Stamps /><Icon name="info" class="ui-i ui-win-badges-info" /></button>
                    </Show>}>
                    <span class="ui-win-tip"><Icon name="lightbulb" class="ui-i" />{t('tip')}</span>
                  </Show>
                </div>
              </div>
            </Show>
          </div>
        }
        actions={<>
          <Button class="ui-win-back" icon="arrow-left" label={t('back', { to: back.to().label })} sfx="close" onClick={goBack} />
          <Button kind={props.next ? 'raised' : 'gold'} icon="rotate-ccw" keys={props.next ? undefined : 'Enter'} sfx="none" ref={(el) => { if (!props.next) el.dataset.autofocus = ''; }} onClick={() => props.again()}>{props.againName ?? t('again')}</Button>
          <Show when={props.next}>{(n) => <Button class="ui-win-next" kind="gold" icon="play" keys="Enter" ref={(el) => { el.dataset.autofocus = ''; }} onClick={() => n().onNext()}>{n().name}</Button>}</Show>
        </>}>
        <Show when={props.numbers?.length}><div class="ui-win-numbers"><For each={props.numbers}>{(n, i) => <Number n={n} best={props.best && i() === 0} />}</For></div></Show>
        <Slot tag="p" class="ui-win-text">{props.text}</Slot>
        <Show when={props.others}>{(o) => <WinLine name={othersTitle()} value={othersLine(o())} onClick={() => setList(true)} />}</Show>
        {props.line}
        {props.rate}
      </Dialog>
      <Show when={rules()}>
        <Dialog label={t('badges')} title={t('badges')} class="ui-win-rules" width={400} onClose={() => setRules(false)}
          actions={<Button kind="gold" icon="check" keys="Enter" sfx="close" ref={(el) => { el.dataset.autofocus = ''; }} onClick={() => setRules(false)}>{t('close')}</Button>}>
          <ul>
            <For each={props.badgeRules?.filter((r) => !!r)}>{(r, i) => (
              <li data-badge={BADGES[i()]}>
                <Icon name={BADGES[i()]!} class="ui-win-rule-badge" />
                <span><strong>{r.name}</strong><Show when={badges().some((b) => b.icon === BADGES[i()])}> <em><Icon name="check" class="ui-i" />{t('earned')}</em></Show><small>{r.text}</small></span>
              </li>
            )}</For>
          </ul>
        </Dialog>
      </Show>
      <Show when={list()}><Dialog label={othersTitle()} class="ui-win-list" width={460} cross={false} onClose={() => setList(false)}><OthersList others={props.others!} level={props.level ?? ''} onBack={() => setList(false)} /></Dialog></Show>
    </>
  );
}

// More, in a play area: what belongs to the level (what 3 stars take, your best, how others did, Restart, Help, Edit a
// copy) and below a line the app's own. A drawer from the bottom for fingers, a menu at the button on a desktop, whose
// bar already has the way back and Restart.
import { createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { signInEnabled } from '../account';
import type { BackTo } from '../back';
import { feedbackOn, openFeedback } from '../feedback';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import type { LevelPage } from '../page';
import { playLayout } from '../layout';
import { BackButton } from '../page/BackButton';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { Menu } from '../ui/Menu';
import { TierBars } from '../ui/Signs';
import { OthersList, othersLine, othersTitle, type Others } from './Others';
import type { PlayLevel } from './PlayFrame';
import './play-menu.css';

const { t } = createI18n({
  en: { more: 'More', close: 'Close', restart: 'Restart', sure: 'Sure?', help: 'Help', edit: 'Edit a copy', best: 'Your best', settings: 'Settings', achievements: 'Achievements', leaderboard: 'Leaderboard' },
  de: { more: 'Mehr', close: 'Schließen', restart: 'Neu starten', sure: 'Sicher?', help: 'Hilfe', edit: 'Kopie bearbeiten', best: 'Dein Bestes', settings: 'Einstellungen', achievements: 'Erfolge', leaderboard: 'Bestenliste' },
});

const APP: { page: LevelPage; icon: string }[] = [{ page: 'settings', icon: 'settings' }, { page: 'achievements', icon: 'medal' }, { page: 'leaderboard', icon: 'podium' }];

export type PlayMenuProps = {
  /** what 3 stars take and other lines about the level */
  goals: { icon?: JSX.Element; text: string; value?: string }[];
  /** the player's best result; null while there is none */
  best?: { stars: JSX.Element; text: string } | null;
  /** missing: nobody else plays this level (the player's own, Zen) */
  others?: Others;
  /** `sure`: something would be lost, so it asks. Zen puts "New board" here. */
  restart?: { name?: string; icon?: string; onRestart: () => void; sure: () => boolean };
  /** missing, as the next one: there is no board (it is loading, or did not load) */
  help?: () => void;
  edit?: () => void;
  /** the large button that goes on (Keep playing, Resume) */
  resume?: string;
  onApp: (page: LevelPage) => void;
  /** the level itself and what was played of it, for feedback about it: enough to play it again. Missing: there is no board */
  state?: () => unknown;
};

/** Asks "Sure?" for three seconds: `press` runs `act` at once, or at the second press when `sure()` says so. */
export function useArmed(act: () => void, sure: () => boolean) {
  const [armed, setArmed] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const press = () => {
    clearTimeout(timer);
    if (armed() || !sure()) { setArmed(false); act(); return; }
    setArmed(true);
    timer = setTimeout(() => setArmed(false), 3000);
  };
  return { armed, press, word: () => t('sure') };
}

/** `turned`: it shows how others did instead. */
function Inside(props: PlayMenuProps & { back: BackTo; onLeave?: (e: MouseEvent) => void; level: PlayLevel; onClose: () => void; turned: boolean; onTurn: (on: boolean) => void }) {
  const touch = () => playLayout() !== 'desktop';
  const then = (act: () => void) => () => { props.onClose(); act(); }; // closed first: the focus is back before the next thing opens
  /** What is wrong is on the board now: it is taken before anything closes. */
  const feedback = () => {
    const from = { place: 'Play area' as const, game: location.pathname.split('/')[1], level: name(), state: props.state?.() };
    then(() => openFeedback(from))();
  };
  const again = useArmed(() => { props.onClose(); props.restart?.onRestart(); }, () => !!props.restart?.sure());
  const name = () => [props.level.kind, props.level.full ?? props.level.name].filter(Boolean).join(' ');
  onMount(() => void props.others?.load());
  const Resume = () => <Show when={touch() && props.resume}><Button class="ui-more-resume" kind="gold" icon="play" sfx="close" onClick={() => props.onClose()}>{props.resume}</Button></Show>;
  let line: HTMLButtonElement | undefined;
  const back = () => { props.onTurn(false); line?.focus(); };
  const Best = () => (
    <span class="ui-more-best">
      <Show when={props.best} fallback={<strong>{othersTitle()}</strong>}>{(b) => <><span>{t('best')} {b().stars}</span><strong>{b().text}</strong></>}</Show>
    </span>
  );
  return (
    <Show when={!props.turned} fallback={<div class="ui-more-turned"><OthersList others={props.others!} level={name()} onBack={back} /><Resume /></div>}>
      <div class="ui-more-in">
        <Show when={touch()}>
          <div class="ui-more-head">
            <BackButton {...props.back} onLeave={props.onLeave} named />
            <div class="ui-more-level">
              <strong><Show when={props.level.tier}>{(n) => <TierBars tier={n()} name={props.level.tierName ?? ''} size={17} />}</Show><span><Show when={props.level.kind}><span class="ui-more-kind">{props.level.kind} </span></Show>{props.level.full ?? props.level.name}</span></strong>
              <Show when={props.level.tier} fallback={<Show when={props.level.by}><small>{props.level.by}</small></Show>}><small><b data-tier={props.level.tier}>{props.level.tierName}</b><Show when={props.level.by}> · {props.level.by}</Show></small></Show>
            </div>
            <Show when={playLayout() === 'phone-side'}><Button shape="round" class="ui-more-close" icon="x" label={t('close')} sfx="close" onClick={() => props.onClose()} /></Show>
          </div>
        </Show>
        <Show when={props.goals.length || props.best || props.others}>
          <div class="ui-more-card">
            <For each={props.goals}>{(g) => <div class="ui-more-line">{g.icon}<span classList={{ 'ui-more-name': !!g.value }}>{g.text}</span><Show when={g.value}><strong>{g.value}</strong></Show></div>}</For>
            <Show when={props.others} fallback={<Show when={props.best}><div class="ui-more-line"><Best /></div></Show>}>{(o) => (
              <button type="button" class="ui-more-line ui-more-others" ref={line} data-sfx="open" onClick={() => props.onTurn(true)}>
                <Best /><span class="ui-more-place">{othersLine(o())}</span><Icon name="chevron-right" class="ui-i" />
              </button>
            )}</Show>
          </div>
        </Show>
        <Show when={props.help}>{(help) => <div class="ui-more-tiles">
          <Show when={touch() && props.restart}>{(r) => <Button shape="tile" kind={again.armed() ? 'red' : 'raised'} class={again.armed() ? 'ui-alarm' : undefined} icon={r().icon ?? 'rotate-ccw'} onClick={again.press}>{again.armed() ? again.word() : r().name ?? t('restart')}</Button>}</Show>
          <Button shape="tile" icon="question" sfx="open" onClick={then(() => help()())}>{t('help')}</Button>
          <Show when={props.edit}>{(edit) => <Button shape="tile" icon="pencil" onClick={then(() => edit()())}>{t('edit')}</Button>}</Show>
        </div>}</Show>
        <Resume />
        <div class="ui-more-app"><For each={APP.filter((a) => a.page !== 'leaderboard' || signInEnabled())}>{(a) => <Button shape="tile" icon={a.icon} label={t(a.page)} sfx="open" onClick={then(() => props.onApp(a.page))} />}</For><Show when={feedbackOn()}><Button shape="tile" icon="megaphone" label="Feedback" popup="dialog" sfx="open" onClick={feedback} /></Show></div>
      </div>
    </Show>
  );
}

export function PlayMenu(props: PlayMenuProps & { anchor: HTMLElement; back: BackTo; onLeave?: (e: MouseEvent) => void; level: PlayLevel; onClose: () => void }) {
  const [turned, setTurned] = createSignal(false);
  return (
    <Show when={playLayout() === 'desktop'} fallback={<Drawer label={t('more')} class="ui-more-drawer" through=".ui-play-back a" opener={props.anchor} onClose={props.onClose}><Inside {...props} turned={turned()} onTurn={setTurned} /></Drawer>}>
      <Menu role="dialog" anchor={props.anchor} label={t('more')} width={turned() ? 380 : 318} veil={false} class="ui-more-menu" onClose={props.onClose}><Inside {...props} turned={turned()} onTurn={setTurned} /></Menu>
    </Show>
  );
}

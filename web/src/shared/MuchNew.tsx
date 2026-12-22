// Before a level outside a game's campaign that brings much the player has not met (MUCH new things or more): the
// question whether to learn them in the campaign first, which introduces them one at a time, or to play anyway (the
// game's help then shows the new cards, shared/HelpBook.tsx). Each game says what is new, in its own words (`what`).
import { onCleanup, onMount } from 'solid-js';
import { appDialogOpen } from './dialog-keys';
import { createI18n } from './i18n';
import { Icon } from './Icon';

/** So many new things in a level outside the campaign, and it asks before it starts. */
export const MUCH = 3;

const { t } = createI18n({
  en: {
    title: 'Much is new here', text: 'This level uses {what} you have not met yet.',
    hint: 'The campaign introduces them one at a time. Play it first to learn them step by step.',
    campaign: 'To the campaign', stay: 'Play anyway',
  },
  de: {
    title: 'Hier ist vieles neu', text: 'Dieses Level nutzt {what}, die du noch nicht kennst.',
    hint: 'Die Kampagne führt sie nacheinander ein. Spiele sie zuerst, um alles Schritt für Schritt zu lernen.',
    campaign: 'Zur Kampagne', stay: 'Trotzdem spielen',
  },
});

/** what: the new things, counted in the game's words ("3 kinds of clue and 2 solving techniques"). leave: to the campaign. */
export type Much = { what: string; leave: () => void };

export function MuchNew(props: { much: Much; onStay: () => void }) {
  // Escape plays on, to the new cards. Caught before the game's own keys: there it closes the help, which marks every
  // card as seen, the ones never shown too.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || appDialogOpen()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) props.onStay();
  };
  onMount(() => window.addEventListener('keydown', onKey, true));
  onCleanup(() => window.removeEventListener('keydown', onKey, true));
  return (
    <div class="overlay much-new" role="dialog" aria-modal="true" aria-labelledby="much-new-title">
      <div class="dialog">
        <Icon name="compass" />
        <h2 id="much-new-title">{t('title')}</h2>
        <p>{t('text', { what: props.much.what })}</p>
        <p>{t('hint')}</p>
        <div class="row">
          <button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={() => props.much.leave()}>{t('campaign')}</button>
          <button type="button" onClick={() => props.onStay()}>{t('stay')}</button>
        </div>
      </div>
    </div>
  );
}

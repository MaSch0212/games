// Before a level outside a game's campaign that brings much the player has not met (MUCH new things or more): the
// question whether to learn them in the campaign first, which introduces them one at a time, or to play anyway (the
// game's help then shows the new cards, shared/HelpBook.tsx). Each game says what is new, in its own words (`what`).
import { Show } from 'solid-js';
import { firstStartDone } from './BetaNotice';
import { createI18n } from './i18n';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Pim } from './ui/Pim';
import './much-new.css';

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

/** Escape plays on, to the new cards. */
export function MuchNew(props: { much: Much; onStay: () => void }) {
  const due = firstStartDone();
  return (
    <Show when={due()}>
      <Dialog class="much-new" label={t('title')} title={t('title')} picture={<div class="ui-pim-close"><Pim mood="shocked" size={127} motion="bob" /></div>} cross={false} veil={false} onClose={() => props.onStay()}
        actions={<>
          <Button icon="play-line" onClick={() => props.onStay()}>{t('stay')}</Button>
          <Button ref={(el) => { el.dataset.autofocus = ''; }} kind="gold" icon="compass" onClick={() => props.much.leave()}>{t('campaign')}</Button>
        </>}>
        <p>{t('text', { what: props.much.what })}</p>
        <p>{t('hint')}</p>
      </Dialog>
    </Show>
  );
}

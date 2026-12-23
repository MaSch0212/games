// How an editor works, card by card: a little scene and a sentence or two. It opens by itself the first time and from
// More at any time. The scenes are the game's; they stand still with reduced motion.
import { createSignal, For, onMount, type JSX } from 'solid-js';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { markSeen } from './once';
import { t } from './strings';
import './how-to.css';

/** `scene`: at most 326 by 160 px */
export type HowCard = { scene: () => JSX.Element; text: string };

/** `seen`: remembers under this name that it was there. */
export function HowTo(props: { cards: HowCard[]; seen: string; onClose: () => void }) {
  const [at, setAt] = createSignal(0);
  onMount(() => markSeen(props.seen));
  const last = () => at() >= props.cards.length - 1;
  const card = () => props.cards[at()];
  return (
    <Dialog class="ui-how" width={layout() === 'phone-side' ? 640 : 366} label={t('howTitle')} title={t('howTitle')} text="start" onClose={props.onClose}
      actions={<>
        <div class="ui-how-dots">
          <For each={props.cards}>{(_, i) => <button type="button" aria-label={t('card', { k: i() + 1, n: props.cards.length })} aria-current={i() === at() ? 'step' : undefined} onClick={() => setAt(i())}><i /></button>}</For>
        </div>
        <Button kind="gold" icon={last() ? 'check' : 'play'} sfx={last() ? 'close' : undefined} onClick={() => (last() ? props.onClose() : setAt(at() + 1))}>{t(last() ? 'gotIt' : 'next')}</Button>
      </>}>
      <div class="ui-how-scene" aria-hidden="true">{card().scene()}</div>
      <p class="ui-how-text" aria-live="polite">{card().text}</p>
    </Dialog>
  );
}

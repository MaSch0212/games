// The level is lost: a card over what has nothing left to do (the cannon), or beside the board where there is room, so
// what is left on the board can still be seen. The way back stays usable. Pim is shocked for a moment, then a little sad.
import { createSignal, onCleanup, onMount } from 'solid-js';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { Button } from '../ui/Button';
import { Pim } from '../ui/Pim';
import './lost-card.css';

const { t } = createI18n({ en: { undo: 'Undo last shot', again: 'Try again' }, de: { undo: 'Letzter Schuss zurück', again: 'Nochmal versuchen' } });

const PIM = { phone: 130, 'phone-side': 76, tablet: 130, 'tablet-side': 110, desktop: 125 }; // px; his picture is empty round him

export function LostCard(props: { title: string; text: string; undo: () => void; /** when it takes back more than the last shot */ undoName?: string; again: () => void }) {
  let main!: HTMLElement;
  const [shock, setShock] = createSignal(true);
  onMount(() => {
    main.focus({ preventScroll: true });
    const timer = setTimeout(() => setShock(false), 1400);
    onCleanup(() => clearTimeout(timer));
  });
  return (
    <section class="ui-lost ui-pim-close" role="alert">
      <Pim mood={shock() ? 'shocked' : 'sad'} size={PIM[playLayout()]} />
      <h2>{props.title}</h2>
      <p>{props.text}</p>
      <div class="ui-lost-actions">
        <Button icon="undo-2" keys="Z" sfx="none" onClick={() => props.undo()}>{props.undoName ?? t('undo')}</Button>
        <Button kind="gold" icon="rotate-ccw" keys="Enter" sfx="none" ref={(el) => { main = el; }} onClick={() => props.again()}>{t('again')}</Button>
      </div>
    </section>
  );
}

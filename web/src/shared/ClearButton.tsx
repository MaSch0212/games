// An editor's Clear: like Restart in the games, a board with something on it is cleared only by a second press within
// 3 seconds (the label turns to `confirm` meanwhile); an empty one at once.
import { createSignal, onCleanup } from 'solid-js';
import { Icon } from './Icon';

export function ClearButton(props: { label: string; confirm: string; empty: boolean; onClear: () => void }) {
  const [armed, setArmed] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  function press() {
    clearTimeout(timer);
    if (props.empty || armed()) { setArmed(false); props.onClear(); return; }
    setArmed(true);
    timer = setTimeout(() => setArmed(false), 3000);
  }
  return (
    <button type="button" class="restart" classList={{ armed: armed() }} onClick={press}>
      <Icon name="trash-2" />
      <span class="lbl stack"><span aria-hidden={armed()}>{props.label}</span><span aria-hidden={!armed()}>{props.confirm}</span></span>
    </button>
  );
}

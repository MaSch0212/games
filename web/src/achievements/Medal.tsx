import { Show } from 'solid-js';
import { Icon } from '../shared/Icon';
import type { Medal as MedalKind } from './store';

/** An achievement's icon on a medal: bronze, silver, gold, or none yet (grey). burst: sparks fly once (an unlock). */
export function Medal(props: { medal?: MedalKind; icon: string; big?: boolean; burst?: boolean; secret?: boolean; label?: string }) {
  return (
    <span class="ach-medal" classList={{ big: !!props.big, burst: !!props.burst }} data-medal={props.medal ?? 'none'} role={props.label ? 'img' : undefined}
      aria-label={props.label} aria-hidden={props.label ? undefined : 'true'}>
      <Icon name={props.secret ? 'eye-off' : props.icon} />
      <Show when={props.burst}><i class="sparks" /></Show>
    </span>
  );
}

import { Show } from 'solid-js';
import { Icon } from '../shared/Icon';
import type { Medal as MedalKind } from './store';
import '../shared/ui/base.css';
import './medal.css';

/** An achievement's icon on a medal: bronze, silver, gold, or none yet (grey). `size`: px (54, which is `big` too); `burst`: sparks fly once (an unlock). */
export function Medal(props: { medal?: MedalKind; icon: string; size?: number; big?: boolean; burst?: boolean; secret?: boolean; label?: string }) {
  return (
    <span class="ui-medal" classList={{ 'ui-medal-burst': !!props.burst }} data-medal={props.medal ?? 'none'} style={{ '--size': `${props.size ?? 54}px` }}
      role={props.label ? 'img' : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : 'true'}>
      <span class="ui-medal-in"><Icon name={props.secret ? 'eye-off' : props.icon} class="ui-i" /></span>
      <Show when={props.burst}><i class="ui-medal-sparks" /></Show>
    </span>
  );
}

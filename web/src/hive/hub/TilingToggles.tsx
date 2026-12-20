// Which cells Endless levels may have: hexagons, octagons, blocks. At least one stays on.
import { For } from 'solid-js';
import { TILINGS } from '../core/endless.js';
import { t } from '../i18n';

export function TilingToggles(props: { value: string[]; onChange: (list: string[]) => void; centered?: boolean }) {
  const toggle = (k: string) => {
    const on = props.value.includes(k);
    if (on && props.value.length === 1) return;
    props.onChange(on ? props.value.filter((x) => x !== k) : TILINGS.filter((x) => x === k || props.value.includes(x)));
  };
  return (
    <div class="seg multi tilings" classList={{ centered: props.centered }} aria-label={t('setTilings')}>
      <For each={TILINGS}>
        {(k) => <button type="button" role="checkbox" data-sfx="toggle" aria-checked={props.value.includes(k) ? 'true' : 'false'} onClick={() => toggle(k)}>{t(`tiling.${k}`)}</button>}
      </For>
    </div>
  );
}

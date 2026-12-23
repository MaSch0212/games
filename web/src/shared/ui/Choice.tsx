// One of a few, all visible: the parts of a tab (Daily, Holidays, Rush), the scope of a list. One stop for the Tab key;
// the arrow keys move and choose.
import { Index, Show } from 'solid-js';
import { Icon } from '../Icon';
import { slides } from './slide';
import './base.css';
import './choice.css';

export type Option<T extends string> = { id: T; name: string; icon?: string };

/** The option an arrow key leads to from `at`, around the ends; null for any other key. */
export function stepTo(key: string, at: number, n: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (at + 1) % n;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (at + n - 1) % n;
  if (key === 'Home') return 0;
  return key === 'End' ? n - 1 : null;
}

/** `wide`: as wide as the page, every option the same width. `gold`: a setting, the boards of the leaderboard, the halves of the help: its choice in gold; a filter or the views of an overview's tab, on a page with a gold button, are not. `columns`: more
 * options than fit side by side, in rows of so many. */
export function Choice<T extends string>(props: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; wide?: boolean; gold?: boolean; columns?: number }) {
  let box!: HTMLDivElement;
  slides(() => box, () => props.value, '[aria-checked="true"]', () => props.options.map((o) => o.id).join());
  const key = (e: KeyboardEvent, i: number) => {
    const to = stepTo(e.key, i, props.options.length);
    if (to === null) return;
    e.preventDefault();
    props.onChange(props.options[to].id);
    (box.children[to] as HTMLElement).focus();
  };
  return (
    <div class="ui-choice" classList={{ 'ui-choice-wide': props.wide, 'ui-choice-gold': props.gold, 'ui-choice-grid': !!props.columns } } style={{ '--cols': props.columns }} role="radiogroup" aria-label={props.label} ref={box}>
      <Index each={props.options}>
        {(o, i) => (
          <button type="button" role="radio" class="ui-choice-one" aria-checked={props.value === o().id ? 'true' : 'false'} tabIndex={props.value === o().id ? 0 : -1}
            onClick={() => { if (props.value !== o().id) props.onChange(o().id); }} onKeyDown={(e) => key(e, i)}>
            <Show when={o().icon}>{(n) => <Icon name={n()} class="ui-i" />}</Show><span>{o().name}</span>
          </button>
        )}
      </Index>
    </div>
  );
}

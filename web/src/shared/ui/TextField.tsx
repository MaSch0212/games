// A line of text to type: a name, a code, a search; with `lines` several. What is wrong with it stands below, in red and read out.
import { createUniqueId, Show } from 'solid-js';
import { Icon } from '../Icon';
import './base.css';
import './text-field.css';

export function TextField(props: {
  label: string; value: string; max?: number; placeholder?: string; icon?: string; error?: string;
  /** the label only for screen readers (a search, a name already told by its row) */
  hideLabel?: boolean;
  type?: 'text' | 'search'; disabled?: boolean;
  /** a longer text, in a box this many lines high (Enter begins a new line) */
  lines?: number;
  ref?: HTMLInputElement | ((el: HTMLInputElement) => void);
  onInput: (v: string) => void; onEnter?: () => void; onEscape?: () => void;
}) {
  const id = createUniqueId();
  // on the field itself, not by Solid's delegation: a dialog around it must not hear the Escape that only ends typing
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.isComposing) props.onEnter?.();
    if (e.key === 'Escape' && props.onEscape) { e.preventDefault(); e.stopPropagation(); props.onEscape(); }
  };
  return (
    <div class="ui-field">
      <label for={id} classList={{ 'ui-unseen': props.hideLabel }}>{props.label}</label>
      <span class="ui-field-box" classList={{ 'ui-field-bad': !!props.error }}>
        <Show when={props.icon}>{(n) => <Icon name={n()} class="ui-i" />}</Show>
        <Show when={!props.lines} fallback={
          <textarea id={id} rows={props.lines} value={props.value} maxLength={props.max} placeholder={props.placeholder} disabled={props.disabled}
            aria-invalid={props.error ? 'true' : undefined} aria-describedby={props.error ? `${id}-e` : undefined} onInput={(e) => props.onInput(e.currentTarget.value)} />
        }>
        <input id={id} ref={props.ref as (el: HTMLInputElement) => void} type={props.type ?? 'text'} value={props.value} maxLength={props.max} placeholder={props.placeholder}
          disabled={props.disabled} autocomplete="off" aria-invalid={props.error ? 'true' : undefined} aria-describedby={props.error ? `${id}-e` : undefined}
          onInput={(e) => props.onInput(e.currentTarget.value)} on:keydown={key} />
        </Show>
      </span>
      <Show when={props.error}><span class="ui-field-error" id={`${id}-e`} role="alert">{props.error}</span></Show>
    </div>
  );
}

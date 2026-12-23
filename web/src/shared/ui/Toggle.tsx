// On or off, at once (docs/ui-style.md). Its words stand beside it, in the row it belongs to.
import './toggle.css';

export const Toggle = (props: { label: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) => (
  <button type="button" role="switch" class="ui-toggle" aria-label={props.label} aria-checked={props.on ? 'true' : 'false'} disabled={props.disabled}
    onClick={() => props.onChange(!props.on)}><i /></button>
);

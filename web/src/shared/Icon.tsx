export const ICONS = '/icons.svg';

export function Icon(props: { name: string; class?: string; label?: string }) {
  return (
    <svg class={props.class ?? 'i'} role={props.label ? 'img' : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : 'true'}>
      <use href={`${ICONS}#${props.name}`} />
    </svg>
  );
}

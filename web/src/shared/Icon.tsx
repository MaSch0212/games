import sprite from './icons.svg?raw';

/** Where an icon of icons.svg is found, for a <use>. The prefix keeps its id apart from the page's own. */
export const iconHref = (name: string) => `#icon-${name}`;

/** Puts the icons into the page, once, before anything is drawn. As a file of their own (<use href="/icons.svg#name">)
 *  the browser asks for them again on every change of view, and they are blank until the answer is there. */
export function showIcons() {
  document.body.insertAdjacentHTML('beforeend', sprite.replaceAll('<symbol id="', '<symbol id="icon-'));
}

export function Icon(props: { name: string; class?: string; label?: string }) {
  return (
    <svg class={props.class ?? 'i'} role={props.label ? 'img' : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : 'true'}>
      <use href={iconHref(props.name)} />
    </svg>
  );
}

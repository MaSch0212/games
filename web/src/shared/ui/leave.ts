// What closes slides out instead of being gone at once. The part itself has ended by then (the page is in reach, the
// focus is back, its keys are off): only its picture stays for a moment, which takes no tap and is not read out.
import { calm } from '../motion';

const MS = 180;

/** Called while `panel` is being taken away (in its onCleanup): it leaves to `to` (a CSS transform), its veil fades. */
export function leave(panel: HTMLElement, veil: HTMLElement, to: string) {
  const from = panel.closest('body > *');
  if (!panel.animate || !from) return; // no animations here: it is simply gone
  const at = getComputedStyle(panel).transform, dim = getComputedStyle(veil).opacity; // it may still be coming in
  const inner = [...panel.querySelectorAll('*')].filter((e) => e.scrollTop).map((e) => [e, e.scrollTop] as const);
  const picture = document.createElement('div');
  picture.inert = true;
  picture.setAttribute('inert', '');
  picture.setAttribute('aria-hidden', 'true');
  picture.style.pointerEvents = 'none';
  picture.append(veil, panel);
  from.before(picture); // where it was, so what opens next lies over it
  for (const [e, top] of inner) e.scrollTop = top; // moving it lost that
  for (const e of [panel, veil]) e.style.animation = 'none';
  const how = { duration: MS, easing: 'ease-in', fill: 'forwards' } as const;
  const out = panel.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: at }, { transform: to }], how);
  veil.animate([{ opacity: dim }, { opacity: 0 }], how);
  out.onfinish = out.oncancel = () => picture.remove();
}

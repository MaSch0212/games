// The tabs of a game's page (Levels, Challenges, Endless, Workshop): every tab with its name while all names fit, else
// icons only, the open tab still with its name (class "compact", hub.css). Measured, not set by the width of the
// screen: names differ in length from one language to another.
import { onCleanup } from 'solid-js';

/** Whether a tab's name is cut: its button narrower than what is in it. */
const cut = (nav: HTMLElement) => [...nav.querySelectorAll<HTMLElement>('[role="tab"]')].some((b) => b.scrollWidth > b.clientWidth + 1)
  || nav.scrollWidth > nav.clientWidth + 1;

export function fitTabs(nav: HTMLElement) {
  const fit = () => {
    nav.classList.remove('compact'); // measured with every name, then folded again if they do not fit
    nav.classList.toggle('compact', cut(nav));
  };
  fit();
  if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
  // the page around them: folded, the tabs take only what their icons need and would not grow with a wider page
  const ro = new ResizeObserver(() => fit());
  ro.observe(nav);
  if (nav.parentElement) ro.observe(nav.parentElement);
  ro.observe(document.body);
  // another tab opened: its name shows, the one before loses it
  const mo = new MutationObserver(() => fit());
  mo.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  onCleanup(() => { ro.disconnect(); mo.disconnect(); });
}

// The way back at the top left of a page. A page opened from another page of the app (a link with `state={cameFrom()}`,
// such as the leaderboard opened from Sokoban) leads back there, through the browser history so that page comes back
// as it was. Otherwise, and when opened on its own (a new tab, a bookmark), it leads to the page's parent.
import { A, useLocation, useNavigate } from '@solidjs/router';
import { onCleanup, onMount } from 'solid-js';
import { Icon } from './Icon';

export type BackTo = { href: string; label: string };
type BackState = { back?: BackTo } | null | undefined;

/** The history state for a link that should lead back to the current page, named by its title. */
export function useCameFrom(): () => { back: BackTo } {
  const location = useLocation();
  return () => ({ back: { href: location.pathname + location.search + location.hash, label: document.title } });
}

/** The state a page was opened with, to hand on when the page replaces its own address (a tab switch). */
export function useBackState(): () => BackState {
  const location = useLocation<BackState>();
  return () => location.state;
}

/**
 * Where the way back leads (`to`) and the handler for a click on it (`onClick`, for a link to `to().href`): to the page
 * this one was opened from, through the browser history, or else to `fallback` (the page's parent).
 */
export function useBack(fallback: () => BackTo) {
  const location = useLocation<BackState>();
  const navigate = useNavigate();
  const from = (): BackTo | undefined => {
    const b = location.state?.back;
    return b && typeof b.href === 'string' && typeof b.label === 'string' ? b : undefined;
  };
  const to = () => from() ?? fallback();
  const onClick = (e: MouseEvent) => {
    if (!from() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(-1);
  };
  return { to, onClick };
}

/**
 * In a page's header without the level's corner (HeadActions, which decides it with its buttons): the link keeps its
 * name while it fits beside the title, measured, else only its arrow (header class "back-small"). The header's sides
 * are equal (game.css), so the link has half of what the title leaves.
 */
function fitBack(link: HTMLElement) {
  const head = link.parentElement;
  if (!head || head.tagName !== 'HEADER' || typeof ResizeObserver === 'undefined') return; // tests (jsdom)
  const fit = () => {
    if (head.querySelector(':scope > .head-actions')) return;
    const title = link.nextElementSibling as HTMLElement | null;
    if (!title) return;
    head.classList.remove('back-small'); // measured with its name (it may have changed), before anything is drawn
    const natural = (e: HTMLElement) => {
      const w = e.style.width, m = e.style.maxWidth;
      e.style.width = 'max-content'; e.style.maxWidth = 'none';
      const n = e.offsetWidth;
      e.style.width = w; e.style.maxWidth = m;
      return n;
    };
    const full = natural(link), tw = natural(title);
    const gap = parseFloat(getComputedStyle(head).columnGap) || 0;
    head.classList.toggle('back-small', full > (head.clientWidth - tw - 2 * gap) / 2 + 0.5);
  };
  const ro = new ResizeObserver(() => fit());
  ro.observe(head);
  ro.observe(link);
  if (link.nextElementSibling) ro.observe(link.nextElementSibling);
  // the link's or the title's words changing (where it leads, a page's own title, a language)
  const mo = new MutationObserver(() => fit());
  if (link.nextElementSibling) mo.observe(link.nextElementSibling, { subtree: true, characterData: true, childList: true });
  mo.observe(link, { subtree: true, characterData: true, childList: true });
  fit();
  onCleanup(() => { ro.disconnect(); mo.disconnect(); head.classList.remove('back-small'); });
}

export function BackLink(props: BackTo) {
  const back = useBack(() => ({ href: props.href, label: props.label }));
  let link!: HTMLAnchorElement;
  onMount(() => fitBack(link));
  return (
    <A ref={link} href={back.to().href} class="back" end onClick={back.onClick}>
      <span class="back-icon"><Icon name="arrow-left" /></span>
      <span class="back-label">{back.to().label}</span>
    </A>
  );
}

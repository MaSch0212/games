// The way back at the top left of a page. A page opened from another page of the app (a link with `state={cameFrom()}`,
// such as the leaderboard opened from Sokoban) leads back there, through the browser history so that page comes back
// as it was. Otherwise, and when opened on its own (a new tab, a bookmark), it leads to the page's parent.
import { A, useLocation, useNavigate } from '@solidjs/router';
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

export function BackLink(props: BackTo) {
  const back = useBack(() => ({ href: props.href, label: props.label }));
  return (
    <A href={back.to().href} class="back" end onClick={back.onClick}>
      <span class="back-icon"><Icon name="arrow-left" /></span>
      <span class="back-label">{back.to().label}</span>
    </A>
  );
}

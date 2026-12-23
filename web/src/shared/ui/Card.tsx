// A card: what belongs together on a page (docs/ui-style.md). `lit`: the one that matters most on the page. With `href`
// the whole card leads there. `edge`: what lies on its top edge (the holidays, shared/page/HolidayEdge.tsx).
import { A } from '@solidjs/router';
import { Show, type JSX } from 'solid-js';
import './card.css';

export function Card(props: { href?: string; state?: unknown; label?: string; lit?: boolean; edge?: JSX.Element; class?: string; sfx?: string; children: JSX.Element }) {
  const cls = () => `ui-card ${props.lit ? 'ui-card-lit' : ''} ${props.class ?? ''}`.replace(/\s+/g, ' ').trim();
  return (
    <Show when={props.href !== undefined} fallback={<section class={cls()} aria-label={props.label}>{props.edge}{props.children}</section>}>
      <A class={`${cls()} ui-card-link`} href={props.href!} state={props.state} aria-label={props.label} data-sfx={props.sfx}>{props.edge}{props.children}</A>
    </Show>
  );
}

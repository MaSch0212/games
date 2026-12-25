// The line below an editor's name: how hard the level is and whether it can be solved, or how much is missing. What is
// missing opens as a bubble over the board, so nothing moves; a tap on the line or the board closes it again.
import { For, Show } from 'solid-js';
import { Icon } from '../Icon';
import { playLayout } from '../layout';
import { ToolBubble } from '../play/ToolBubble';
import { Pim } from '../ui/Pim';
import { TierBars } from '../ui/Signs';
import { t } from './strings';
import './problems.css';

export type EditResult =
  /** not known yet */
  | { state: 'busy' }
  /** `text`: "Solvable in 13 moves"; `short`: where there is little room ("13 moves"); `badge`: what the second badge asks for, behind its sign */
  | { state: 'ok'; text: string; short?: string; badge?: { n: number; says: string }; tier: number; tierName: string }
  /** `problems`: a sentence for each; `text`: in place of "2 things missing" ("No solution", "Draw some cells") */
  | { state: 'bad'; text?: string; problems: string[] };

export function Problems(props: { result: EditResult; shared: boolean; open: boolean; onOpen: (open: boolean) => void }) {
  let line: HTMLButtonElement | undefined;
  const ok = () => { const r = props.result; return r.state === 'ok' ? r : undefined; };
  const bad = () => { const r = props.result; return r.state === 'bad' ? r : undefined; };
  const side = () => playLayout() === 'phone-side', narrow = () => side() || playLayout() === 'tablet';
  return (
    <div class="ui-edit-result">
      <Show when={ok()}>{(r) => <>
        <TierBars tier={r().tier} name={r().tierName} size={14} />
        <Show when={!props.shared}><Icon name="circle-check" class="ui-i ui-edit-ok" label={t('solvable')} /><span title={r().text}>{narrow() ? r().short ?? r().text : r().text}</span>
          <Show when={r().badge}>{(b) => <span class="ui-edit-badge" role="img" aria-label={b().says} title={b().says}><Icon name="badge-star" class="ui-i" />{b().n}</span>}</Show></Show>
      </>}</Show>
      <Show when={props.shared}><Icon name="lock" class="ui-i ui-edit-lock" /><span>{t(side() ? 'shared' : 'sharedNote')}</span></Show>
      <Show when={!props.shared && props.result.state === 'busy'}><span role="status">{t('checking')}</span></Show>
      <Show when={!props.shared && bad()}>{(r) => <>
        <button ref={line} type="button" class="ui-edit-bad" aria-expanded={props.open} data-sfx={props.open ? 'close' : 'open'} onClick={() => props.onOpen(!props.open)}>
          <Icon name="alert" class="ui-i" /><span>{r().text ?? t(r().problems.length === 1 ? 'problems1' : 'problems', { n: r().problems.length })}</span><Icon name="chevron-down" class="ui-i ui-edit-bad-more" />
        </button>
        <Show when={props.open}>
          <ToolBubble anchor={line} kind="bad" beside={side()} onClose={() => { props.onOpen(false); line?.focus(); }}>
            <div class="ui-edit-problems"><span class="ui-pim-close"><Pim size={64} mood="shocked" /></span><ul><For each={r().problems}>{(p) => <li>{p}</li>}</For></ul></div>
          </ToolBubble>
        </Show>
      </>}</Show>
    </div>
  );
}

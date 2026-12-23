// A tool's picture: the cell it makes in the comb's colours, or a line clue's tab, with the clue it places.
import { Show } from 'solid-js';
import { isLineTool, type ToolId } from './tools';

const GLYPH: Partial<Record<ToolId, string>> = { patch: '3', empty: '2', together: '{2}', apart: '-2-', hidden: '?', radius: '3', line: '2', lineTogether: '{2}', lineApart: '-2-' };
const KIND: Partial<Record<ToolId, string>> = { honey: 'honey', radius: 'honey', gap: 'gap', cap: 'cap', patch: 'cap' };

export function ToolPic(props: { id: ToolId }) {
  const glyph = GLYPH[props.id], line = isLineTool(props.id);
  return (
    <svg class="hive-tool" viewBox="0 0 40 36" data-kind={line ? 'line' : props.id === 'block' ? 'block' : KIND[props.id] ?? 'comb'} data-patch={props.id === 'patch' ? '' : undefined}>
      <Show when={!line && props.id !== 'block'}><polygon points="10,1 30,1 39,18 30,35 10,35 1,18" /></Show>
      <Show when={line}><rect x="5" y="7" width="30" height="22" rx="6" /></Show>
      {/* four units, joined into one */}
      <Show when={props.id === 'block'}><rect x="4" y="2" width="32" height="32" rx="3" /><path d="M20 2V34M4 18H36" /></Show>
      <Show when={props.id === 'patch'}><circle cx="20" cy="18" r="9.5" /></Show>
      <Show when={glyph}><text x="20" y={glyph!.length > 2 ? 22.4 : 23.4} classList={{ small: glyph!.length > 2 }}>{glyph}</text></Show>
    </svg>
  );
}

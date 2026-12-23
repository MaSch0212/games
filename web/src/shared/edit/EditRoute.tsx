// The page at "/<game>/editor/:id?": an editor for each level that is opened, a new one when another level is, and the
// same one when a new level gets its id. A level that is not there is said, with the way to the Workshop.
import { useParams } from '@solidjs/router';
import { createMemo, Show, untrack, type JSX } from 'solid-js';
import type { BackTo } from '../back';
import { BackButton } from '../page/BackButton';
import { StateCard } from '../ui/StateCard';
import { t } from './strings';
import '../ui/base.css';
import './edit-route.css';

/** `has`: whether the level is there. `children`: the editor, for `useEditor`'s `id` and `made`. */
export function EditRoute(props: { back: BackTo; has: (id: string) => boolean; children: (id: string | undefined, made: (id: string) => void) => JSX.Element }) {
  const params = useParams<{ id?: string }>();
  // the level the editor is for; its id may still come, and the address follows
  const open = createMemo<{ id?: string }>((was) => (was && was.id === params.id ? was : { id: params.id }));
  return (
    <Show when={open()} keyed>
      {(level) => level.id && !untrack(() => props.has(level.id!)) /* one deleted while it is open stays open */
        ? (
          <main class="ui-edit-gone">
            <div><BackButton {...props.back} /></div>
            <StateCard failed mood="looking" title={t('gone')} text={t('goneText')} action={{ name: t('toWorkshop'), icon: 'hammer', href: props.back.href }} />
          </main>
        )
        : props.children(level.id, (id) => { level.id = id; })}
    </Show>
  );
}

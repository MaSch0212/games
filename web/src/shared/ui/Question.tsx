// A question before something is done, in place of the browser's own: `if (await ask({...})) ...`. Questions asked while
// one is open wait for their turn. QuestionHost shows them, once in the app (App.tsx).
import { createSignal, onCleanup, Show, type JSX } from 'solid-js';
import { Button } from './Button';
import { Dialog } from './Dialog';

export type Question = {
  title: string;
  text?: string;
  picture?: JSX.Element;
  /** what is done, said by its button ("Delete for good"), and what the other one means ("Keep it") */
  yes: string;
  no: string;
  yesIcon?: string;
  noIcon?: string;
  /** it cannot be undone: red, and the focus on `no` */
  danger?: boolean;
};

type Asked = Question & { answer: (yes: boolean) => void };
const [line, setLine] = createSignal<Asked[]>([]);

/** Asks the player; Escape and a tap beside it mean no. */
export const ask = (q: Question) => new Promise<boolean>((answer) => {
  if (!hosts) console.error('ask(): no QuestionHost is there to show it', q.title);
  setLine((l) => [...l, { ...q, answer }]);
});
let hosts = 0;

export function QuestionHost() {
  hosts++;
  onCleanup(() => hosts--);
  const answer = (q: Asked, yes: boolean) => { setLine((l) => l.filter((x) => x !== q)); q.answer(yes); };
  return (
    <Show when={line()[0]} keyed>{(q) => (
      <Dialog role="alertdialog" label={q.title} title={q.title} picture={q.picture} text="start" cross={false} onClose={() => answer(q, false)}
        actions={<>
          <Button ref={(el) => { if (q.danger) el.dataset.autofocus = ''; }} icon={q.noIcon} onClick={() => answer(q, false)}>{q.no}</Button>
          <Button ref={(el) => { if (!q.danger) el.dataset.autofocus = ''; }} kind={q.danger ? 'red' : 'gold'} icon={q.yesIcon} onClick={() => answer(q, true)}>{q.yes}</Button>
        </>}>
        {q.text}
      </Dialog>
    )}</Show>
  );
}

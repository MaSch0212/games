// How the editor is worked on a touch screen, shown once (and from the Help button): one finger draws the chosen cell,
// line clues go on the dashed spots, two fingers move and zoom the board. Cards of the shared carousel, each with a
// little scene in CSS that loops (as Bubbles').
import { For } from 'solid-js';
import { Carousel } from '../../shared/Carousel';
import { t } from '../i18n';

const SEEN = 'games.hive.editorTips';
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** Whether the tips open by themselves: on a touch screen, the first time. */
export function tipsDue(): boolean {
  if (!touchScreen()) return false;
  try { return localStorage.getItem(SEEN) !== 'seen'; } catch { return false; }
}
function seen() { try { localStorage.setItem(SEEN, 'seen'); } catch { /* storage unavailable */ } }

const Finger = (props: { class: string }) => <span class={`edtip-finger ${props.class}`} aria-hidden="true" />;
const HEX = '10,1 30,1 39,18 30,35 10,35 1,18';
/** A cell: wax, honey or dark comb. */
export const HexPic = (props: { kind: 'cap' | 'honey' | 'comb' | 'gap'; class?: string; style?: Record<string, string> }) => (
  <svg class={`edtip-hex ${props.kind} ${props.class ?? ''}`} style={props.style} viewBox="0 0 40 36" aria-hidden="true"><polygon points={HEX} /></svg>
);

/** A finger dragged along a row: a cell of honey appears under it, one after the other. */
function PaintScene() {
  return (
    <div class="edtip-board" aria-hidden="true">
      <For each={[0, 1, 2, 3, 4]}>{(k) => <HexPic kind="honey" class={`edtip-bubble edtip-b${k}`} style={{ left: `${18 + k * 36}px` }} />}</For>
      <Finger class="edtip-drag" />
    </div>
  );
}

/** A row of comb with a dashed spot above: a finger taps it, a line clue appears there. */
function LineScene() {
  return (
    <div class="edtip-board" aria-hidden="true">
      <For each={[0, 1, 2, 3, 4]}>{(k) => <HexPic kind="cap" class="edtip-cell" style={{ left: `${18 + k * 36}px`, top: `${k & 1 ? 74 : 62}px` }} />}</For>
      <span class="edtip-slot" />
      <span class="edtip-tab">2</span>
      <Finger class="edtip-tap" />
    </div>
  );
}

/** Two fingers moving up: the board moves with them. */
function MoveScene() {
  return (
    <div class="edtip-board" aria-hidden="true">
      <div class="edtip-rows">
        <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>
          {(r) => (
            <div class="edtip-row" style={{ 'margin-left': r & 1 ? '16px' : '0' }}>
              <For each={[0, 1, 2, 3, 4, 5]}>{(c) => <HexPic kind={(r * 2 + c) % 3 ? 'cap' : 'honey'} />}</For>
            </div>
          )}
        </For>
      </div>
      <Finger class="edtip-two edtip-left" />
      <Finger class="edtip-two edtip-right" />
    </div>
  );
}

export function EditorTips(props: { onClose: () => void }) {
  const close = () => { seen(); props.onClose(); };
  return (
    <div class="overlay">
      <div class="dialog hive-help editor-tips">
        <h2>{t('edTip.title')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={close} onClose={close} slides={[
          { section: t('edTip.title'), body: () => <><PaintScene /><p>{t('edTip.paint')}</p></> },
          { section: t('edTip.title'), body: () => <><LineScene /><p>{t('edTip.lines')}</p></> },
          { section: t('edTip.title'), body: () => <><MoveScene /><p>{t('edTip.move')}</p></> },
        ]} />
      </div>
    </div>
  );
}

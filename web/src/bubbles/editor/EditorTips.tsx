// How the editor is worked on a touch screen, shown once (and from the hint below the board): one finger places the
// chosen bubble, two fingers scroll. Two cards of the shared carousel, each with a little scene in CSS that loops: a
// finger drawing a line of bubbles, two fingers moving the board up.
import { For } from 'solid-js';
import { Carousel } from '../../shared/Carousel';
import { theme } from '../../shared/theme';
import { t } from '../i18n';
import { toolPictures } from './tools';

const SEEN = 'games.bubbles.editorTips';
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** Whether the tips open by themselves: on a touch screen, the first time. */
export function tipsDue(): boolean {
  if (!touchScreen()) return false;
  try { return localStorage.getItem(SEEN) !== 'seen'; } catch { return false; }
}
function seen() { try { localStorage.setItem(SEEN, 'seen'); } catch { /* storage unavailable */ } }

const Finger = (props: { class: string }) => <span class={`edtip-finger ${props.class}`} aria-hidden="true" />;

/** A finger dragged along a row: a bubble appears under it, one after the other. */
function PaintScene() {
  const pic = () => toolPictures(1, theme()).bubble;
  return (
    <div class="edtip-board" aria-hidden="true">
      <For each={[0, 1, 2, 3, 4]}>{(k) => <img class={`edtip-bubble edtip-b${k}`} style={{ left: `${18 + k * 36}px` }} src={pic()} alt="" />}</For>
      <Finger class="edtip-drag" />
    </div>
  );
}

/** Two fingers moving up: the board moves with them, showing the rows further down. */
function ScrollScene() {
  const pics = () => [1, 2, 3, 4, 5, 6].map((c) => toolPictures(c, theme()).bubble);
  return (
    <div class="edtip-board" aria-hidden="true">
      <div class="edtip-rows">
        <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>
          {(r) => (
            <div class="edtip-row" style={{ 'margin-left': r & 1 ? '16px' : '0' }}>
              <For each={[0, 1, 2, 3, 4, 5]}>{(c) => <img src={pics()[(r + c) % 6]} alt="" style={{ visibility: (r * 2 + c) % 3 ? 'hidden' : undefined }} />}</For>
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
      <div class="dialog bubbles-help editor-tips">
        <h2>{t('edTip.title')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={close} onClose={close} slides={[
          { section: t('edTip.title'), body: () => <><PaintScene /><p>{t('edTip.paint')}</p></> },
          { section: t('edTip.title'), body: () => <><ScrollScene /><p>{t('edTip.scroll')}</p></> },
        ]} />
      </div>
    </div>
  );
}

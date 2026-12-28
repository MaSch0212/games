// Every tray still to come, lane by lane in its order: what waits behind the foot of the board can be planned for. What is hidden
// (a mystery tray) stays hidden here too. Opened by a tap on the lanes, or with V.
import { Dialog } from '../../shared/ui/Dialog';
import type { Board, State } from '../core/types';
import { t } from '../i18n';
import { pictureOf } from './level-picture';
import { drawCoupling, drawTray, LANE, STEP } from './paint';
import { ICE } from '../core/board.js';

/** The trays of each lane from its front on, as they are now: `i` in the lane, `has` and `more`: the marbles in each half of the front one. */
export function traysLeft(B: Board, S: State) {
  return B.lanes.map((lane, l) => {
    const at = S.a[B.pos + l]!, open = S.a[B.open + l]!;
    return lane.slice(at).map((tr, k) => {
      const front = k === 0;
      return {
        i: at + k, tr, front, hidden: tr.hidden && !front, lock: tr.lock && !(front && open & 1), ice: tr.ice ? Math.max(0, ICE - (front ? open >> 3 : 0)) : 0,
        wool: tr.wool && !(S.a[B.keys]! & (4 << tr.wool)) ? tr.wool : 0, has: front && open & 2 ? 3 : 0, more: front && open & 4 ? 3 : 0,
      };
    });
  });
}

export function TraysDialog(props: { B: Board; state: State; onClose: () => void }) {
  const lanes = traysLeft(props.B, props.state), L = lanes.length, longest = Math.max(1, ...lanes.map((l) => l.length));
  const box = { x: -LANE / 2 - 0.05, y: -0.33, w: L * LANE + 0.1, h: (longest - 1) * STEP + 0.78 }, size = Math.min(58, 290 / box.w);
  const picture = pictureOf(box, box.w * size, box.h * size, (c, k) => {
    lanes.forEach((lane, l) => {
      for (const x of [...lane].reverse()) {
        const on = !!x.wool && lane.find((y) => y.i === x.i + 1)?.wool === x.wool;
        c.save(); c.translate(l * LANE * k, (x.i - lane[0]!.i) * STEP * k);
        drawTray(c, { ...x.tr, hidden: x.hidden, lock: x.lock, ice: x.ice, wool: x.wool }, k, x.front, x.has, false, x.more, on);
        c.restore();
      }
    });
    lanes.forEach((lane, l) => { for (const x of lane) {
      const { lane: o, other } = x.tr, j = o > l ? other - (lanes[o]![0]?.i ?? Infinity) : -1;
      if (j >= 0) drawCoupling(c, (l * LANE + 0.33) * k, ((x.i - lane[0]!.i) * STEP + 0.02) * k, (o * LANE - 0.33) * k, (j * STEP + 0.02) * k, k);
    } });
  });
  const told = () => lanes.map((lane, l) => `${t('trays.lane', { n: l + 1 })}: ${lane.map((x) => (x.hidden ? '?' : [x.tr.color, x.tr.two].filter(Boolean).map((c) => t(`colour.${c}`)).join('/'))).join(', ') || '–'}`).join('. ');
  return (
    <Dialog label={t('trays.title')} title={t('trays.title')} width={380} onClose={() => props.onClose()}>
      <p>{t('trays.text')}</p>
      <img class="marbles-trays" src={picture} width={Math.round(box.w * size)} height={Math.round(box.h * size)} alt={told()} />
    </Dialog>
  );
}

// The picture of the announcement about sound (NEWS, `scene: 'sound'`): Pim with headphones on, notes dancing round him
// and the levels of an equalizer behind. Drawn here, so it follows the theme and is sharp at any size.
import { For } from 'solid-js';
import { Pim } from './ui/Pim';
import './sound-picture.css';

/** Headphones, by Pim's `hat`: the band over his head, a cushion at each side. `top`: the top of his body, `r` its radius. */
export function headphones(ctx: CanvasRenderingContext2D, x: number, top: number, r: number) {
  const y = top + r, line = 'rgba(40, 16, 4, 0.6)';
  ctx.save();
  ctx.lineCap = 'round';
  const band = () => { ctx.beginPath(); ctx.ellipse(x, y - r * 0.04, r * 1.1, r * 1.17, 0, Math.PI * 1.03, Math.PI * 1.97); ctx.stroke(); };
  ctx.strokeStyle = line; ctx.lineWidth = r * 0.25; band();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = r * 0.18; band();
  ctx.strokeStyle = 'rgba(255, 246, 214, 0.75)'; ctx.lineWidth = r * 0.05;
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.04, r * 1.13, r * 1.2, 0, Math.PI * 1.2, Math.PI * 1.55); ctx.stroke();
  for (const s of [-1, 1]) {
    const part = (dx: number, w: number, h: number, fill: string | CanvasGradient) => {
      ctx.beginPath(); ctx.roundRect(x + s * dx * r - (w * r) / 2, y + r * 0.04 - (h * r) / 2, w * r, h * r, r * 0.15);
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = r * 0.05; ctx.stroke();
    };
    const shell = ctx.createLinearGradient(0, y - r * 0.4, 0, y + r * 0.45);
    shell.addColorStop(0, '#ffd27a'); shell.addColorStop(1, '#f08a24');
    part(0.98, 0.24, 0.72, '#3a3450'); // the cushion, against his head
    part(1.2, 0.3, 0.6, shell);
  }
  ctx.restore();
}

/** Where the notes are (in a picture of 324 × 168), how large and turned, which kind (two: a pair under a beam), and when they sway. */
const NOTES = [
  { x: 58, y: 66, size: 1.25, turn: -12, two: true, color: '#ff6b8b' },
  { x: 104, y: 34, size: 0.8, turn: 8, color: '#ffc53d' },
  { x: 30, y: 118, size: 0.8, turn: 10, color: '#8f7bff' },
  { x: 222, y: 36, size: 0.85, turn: -8, two: true, color: '#35c98f' },
  { x: 268, y: 78, size: 1.3, turn: 12, color: '#4fb3ff' },
  { x: 300, y: 36, size: 0.7, turn: -6, color: '#ff8f3d' },
];
const BARS = [30, 52, 38, 66, 48, 80, 58, 92, 70, 92, 58, 80, 48, 66, 38, 52, 30];

export function SoundPicture() {
  return (
    <span class="sound-picture" aria-hidden="true">
      <svg viewBox="0 0 324 168">
        <g class="sound-picture-bars"><For each={BARS}>{(h, i) => <rect x={12 + i() * 18} y={168 - h} width="12" height={h + 6} rx="5" style={{ 'animation-delay': `${-((i() * 5) % 7) * 0.23}s` }} />}</For></g>
        <For each={NOTES}>{(n, i) => (
          <g transform={`translate(${n.x} ${n.y}) rotate(${n.turn}) scale(${n.size})`}>
            <g class="sound-picture-note" style={{ color: n.color, 'animation-delay': `${-i() * 0.55}s` }}>
              {/* the same shape twice: a dark rim, then the colour */}
              <For each={['rim', 'ink']}>{(as) => (
                <g class={`sound-picture-${as}`}>
                  <path d={n.two ? 'M-8 13V-12L14 -17V8' : 'M4 12V-16C6 -9 14 -8 13 1'} />
                  {n.two ? <path d="M-8 -7L14 -12" /> : null}
                  <ellipse cx={n.two ? -13 : -1} cy="13" rx="6.4" ry="4.8" transform={`rotate(-20 ${n.two ? -13 : -1} 13)`} />
                  {n.two ? <ellipse cx="9" cy="8" rx="6.4" ry="4.8" transform="rotate(-20 9 8)" /> : null}
                </g>
              )}</For>
            </g>
          </g>
        )}</For>
      </svg>
      <Pim size={260} mood="happy" motion="bob" outfit={null} hat={headphones} />
    </span>
  );
}

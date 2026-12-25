// An undo plays like rewinding a video tape, the same in every game: the picture tears into shifted bands, colour fringes,
// scan lines and a rolling bar of noise, with a rewind sign in the corner. The board shows the state gone back to (and may
// play the move backwards) under it. With reduced motion a game leaves it out.

export const REWIND_MS = 420;

/** The effect for one canvas: `draw` goes over a picture just drawn; `p`: how far the rewind is, 0 to 1; `sign`: with ◀◀. */
export function createTape() {
  let copy: HTMLCanvasElement | null = null;
  return {
    draw(ctx: CanvasRenderingContext2D, p: number, dpr: number, sign = true) {
      const { canvas } = ctx, W = canvas.width, H = canvas.height, k = 1 - p;
      copy ??= document.createElement('canvas');
      if (copy.width !== W || copy.height !== H) { copy.width = W; copy.height = H; }
      const v = copy.getContext('2d');
      if (!v || !W || !H) return;
      v.clearRect(0, 0, W, H); v.drawImage(canvas, 0, 0);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (let y = 0; y < H;) { // torn bands
        const bh = Math.round((6 + Math.random() * 26) * dpr), dx = (Math.random() - 0.5) * 18 * dpr * k * (Math.random() < 0.3 ? 2.5 : 1);
        ctx.drawImage(copy, 0, y, W, bh, dx, y, W, bh);
        y += bh;
      }
      ctx.globalCompositeOperation = 'lighter'; // colour fringes
      ctx.globalAlpha = 0.22 * k;
      ctx.drawImage(copy, 4 * dpr * k, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(120, 160, 255, ${0.12 * k})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgba(0, 0, 0, ${0.25 * k})`; // scan lines
      for (let y = 0; y < H; y += 3 * dpr) ctx.fillRect(0, y, W, dpr);
      const bar = H * (1 - ((p * 1.6) % 1)), bh = 26 * dpr; // the rolling noise bar
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.45 * k})`;
        ctx.fillRect(Math.random() * W, bar + Math.random() * bh - bh / 2, (4 + Math.random() * 30) * dpr, dpr * (1 + Math.random() * 2));
      }
      ctx.globalCompositeOperation = 'source-over';
      if (sign) {
        const s = 11 * dpr, x0 = 14 * dpr, y0 = 14 * dpr;
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'; ctx.shadowBlur = 6 * dpr;
        for (const o of [0, s]) { ctx.beginPath(); ctx.moveTo(x0 + o, y0 + s / 2); ctx.lineTo(x0 + o + s, y0); ctx.lineTo(x0 + o + s, y0 + s); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    },
  };
}

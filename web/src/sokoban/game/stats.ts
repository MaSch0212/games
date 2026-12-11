// Load figures for the overlay on the game page: what the game itself costs each second, as a share of one CPU core.
// Browsers do not tell a page how busy the CPU or GPU is, so the game times its own work: drawing the board (the
// commands; the GPU then works on them by itself, which cannot be timed without slowing the game down), the stuck check
// (the quick search on the page and the long one in its worker) and tips (in their worker). Late timers show whether
// the page as a whole is kept waiting. Chrome and Edge also report how loaded the device is (Compute Pressure API).
// Switched on with ?stats (off with ?stats=0) and remembered on the device; it only shows figures, so it is offered on
// the public site too.
const KEY = 'games.sokoban.stats';

function read(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('stats');
    if (q !== null) {
      const on = q !== '0' && q !== 'false' && q !== 'off';
      if (on) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
      return on;
    }
    return localStorage.getItem(KEY) === '1';
  } catch { return false; }
}

/** The running totals; the parts of the game add to them while `on`. */
export const stats = { on: typeof location !== 'undefined' && read(), drawMs: 0, frames: 0, quickMs: 0, workerMs: 0, tipMs: 0 };

export type Second = {
  fps: number;
  drawMs: number;    // per second
  quickMs: number;
  workerMs: number;
  tipMs: number;
  lateMs: number;    // the longest a timer was kept waiting
  pressure: string | null; // 'nominal' | 'fair' | 'serious' | 'critical', where the browser reports it
};

/** Calls `report` once a second with the last second's figures; returns a function that stops it. */
export function watchStats(report: (s: Second) => void): () => void {
  const TICK = 50;
  let last = performance.now(), lateMs = 0, since = last;
  let pressure: string | null = null, observer: { disconnect(): void } | null = null;
  const PO = (globalThis as any).PressureObserver;
  if (PO) {
    try {
      const o = new PO((records: { state: string }[]) => { pressure = records[records.length - 1]?.state ?? pressure; });
      Promise.resolve(o.observe('cpu')).catch(() => {});
      observer = o;
    } catch { observer = null; }
  }
  stats.drawMs = stats.frames = stats.quickMs = stats.workerMs = stats.tipMs = 0;
  const tick = setInterval(() => {
    const now = performance.now();
    lateMs = Math.max(lateMs, now - last - TICK);
    last = now;
    if (now - since < 1000) return;
    const k = 1000 / (now - since);
    report({
      fps: stats.frames * k, drawMs: stats.drawMs * k, quickMs: stats.quickMs * k, workerMs: stats.workerMs * k,
      tipMs: stats.tipMs * k, lateMs: Math.max(0, lateMs), pressure,
    });
    stats.drawMs = stats.frames = stats.quickMs = stats.workerMs = stats.tipMs = 0;
    lateMs = 0;
    since = now;
  }, TICK);
  return () => { clearInterval(tick); observer?.disconnect(); };
}

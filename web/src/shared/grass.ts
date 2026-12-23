// The grass of Easter, blade by blade: on a card's edge and the tabs (page/HolidayEdge.tsx) and along the bottom of a
// page (Festive.tsx).

/** Its greens, one blade after the other. */
export const GRASS = ['#4f9a3c', '#3f8232', '#66b34c'];

/** A number from 0 to 1 out of n, the same every time. */
export const wobble = (n: number, k: number) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** A blade that stands on (x, y), h high, its tip `lean` to the side: the path of its shape. */
export function bladeOf(x: number, y: number, h: number, lean: number): string {
  const at = (dx: number, dy: number) => `${(x + dx).toFixed(1)} ${(y - dy).toFixed(1)}`;
  return `M${at(-2, 0)}Q${at(-1 + lean * 0.3, h * 0.6)} ${at(lean, h)}Q${at(2 + lean * 0.2, h * 0.5)} ${at(2.5, 0)}Z`;
}

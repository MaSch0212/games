// Finds shadows and focus outlines that something around them cuts off (a scrolling or clipping box without room for
// them). For the browser's console on the dev server, on any page, with every dialog and menu open that has one:
//   (await import('/src/shared/dev/cut-off.ts')).cutOff()
// Each line: what is cut, by what, and how many px at the top, right, bottom and left. What the screen's edge cuts is left out.

/** How far a box's shadows are seen: top, right, bottom, left (a blur is as good as gone after 0.6 of it). */
function reach(shadow: string): number[] {
  let out = [0, 0, 0, 0];
  for (const one of shadow.split(/,(?![^(]*\))/)) {
    const n = one.replace(/[a-z]+\([^)]*\)/g, '').match(/-?[\d.]+px/g)?.map(parseFloat);
    if (!n || one.includes('inset')) continue;
    const [x, y, blur = 0, spread = 0] = n, r = blur * 0.6 + spread;
    out = [r - y, r + x, r + y, r - x].map((v, i) => Math.max(v, out[i]));
  }
  return out;
}

export function cutOff(root: ParentNode = document): string[] {
  const found = new Set<string>();
  for (const el of root.querySelectorAll<HTMLElement>('body *')) {
    const style = getComputedStyle(el);
    if (!el.getClientRects().length || style.visibility === 'hidden') continue;
    const focus = el.matches('a[href], button, input, select, textarea, [tabindex="0"]') ? 4 + Math.min(0, parseFloat(style.outlineOffset)) : 0;
    const need = reach(style.boxShadow).map((v) => Math.max(v, focus));
    if (!need.some((v) => v > 0)) continue;
    const r = el.getBoundingClientRect();
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const b = p.getBoundingClientRect(), top = b.top - p.scrollTop, left = b.left - p.scrollLeft;
        // against all that can be scrolled to, not only what is seen now
        const scrolls = (o: string) => o === 'auto' || o === 'scroll';
        const box = [top, left + (scrolls(s.overflowX) ? Math.max(p.scrollWidth, b.width) : b.width), top + (scrolls(s.overflowY) ? Math.max(p.scrollHeight, b.height) : b.height), left];
        const screen = [0, innerWidth, innerHeight, 0];
        const cut = [box[0] - r.top + need[0], r.right + need[1] - box[1], r.bottom + need[2] - box[2], box[3] - r.left + need[3]]
          .map((v, i) => (Math.abs(box[i] - screen[i]) < 1 ? 0 : Math.max(0, Math.round(v))));
        if (cut.some(Boolean)) found.add(`${el.getAttribute('class') ?? el.tagName} | in ${p.getAttribute('class') ?? p.tagName} | ${cut.join(' ')}`);
      }
      if (s.position === 'fixed') break;
    }
  }
  return [...found];
}

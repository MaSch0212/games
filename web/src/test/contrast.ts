/** The contrast of two colours (#rrggbb) after WCAG 2: 1 to 21; text needs 4.5. */
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The variables a style sheet sets in the block of `selector`. */
export function cssVars(css: string, selector: string): Record<string, string> {
  const at = css.indexOf(`${selector} {`);
  const block = at < 0 ? '' : css.slice(css.indexOf('{', at) + 1, css.indexOf('\n}', at)).replace(/\/\*[\s\S]*?\*\//g, '');
  return Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

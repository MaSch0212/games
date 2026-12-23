// Keeps the shared parts, the style guide and the development page together (docs/ui-style.md).
import { expect, test } from 'vitest';
import guide from '../../../../docs/ui-style.md?raw';
import parts1 from '../dev/UiPage.tsx?raw';
import parts2 from '../dev/PlayExample.tsx?raw';
import parts3 from '../dev/HubExample.tsx?raw';
import parts4 from '../dev/EditExample.tsx?raw';

const page = parts1 + parts2 + parts3 + parts4;

const parts = Object.keys({ ...import.meta.glob('./*.tsx'), ...import.meta.glob('../page/*.tsx'), ...import.meta.glob('../play/*.tsx'), ...import.meta.glob('../hub/*.tsx'), ...import.meta.glob('../edit/*.tsx') })
  .filter((f) => !f.includes('.test.')).map((f) => f.replace(/^.*\/|\.tsx$/g, ''));
const sheets = Object.entries({ ...import.meta.glob<string>('./*.css', { query: '?raw', import: 'default', eager: true }), ...import.meta.glob<string>('../page/*.css', { query: '?raw', import: 'default', eager: true }), ...import.meta.glob<string>('../play/*.css', { query: '?raw', import: 'default', eager: true }), ...import.meta.glob<string>('../hub/*.css', { query: '?raw', import: 'default', eager: true }), ...import.meta.glob<string>('../edit/*.css', { query: '?raw', import: 'default', eager: true }) })
  .map(([f, css]) => [f, css.replace(/\/\*[\s\S]*?\*\//g, '')] as const);

test.each(parts)('%s stands in the guide and on the development page', (name) => {
  expect(guide).toContain(`### \`${name}\``);
  expect(page).toMatch(new RegExp(`from '\\.\\./(ui|page|play|hub|edit)/${name}'`));
});

test.each(sheets)('%s keeps to the rules', (_, css) => {
  const selectors = [...css.matchAll(/([^{};]+)\{/g)].map((m) => m[1]).filter((s) => !s.trim().startsWith('@')).join('\n');
  expect([...selectors.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]).filter((c) => !c.startsWith('ui-'))).toEqual([]);
  expect(css.match(/#[0-9a-f]{3,8}\b/gi)).toBeNull(); // colours are variables (styles/tokens.css)
  expect(css).not.toMatch(/@media[^{]*\((min|max)-width/); // the layout is decided in shared/layout.ts
  if (/\banimation(-name)?:\s*(?!none)/.test(css)) expect(css).toContain('prefers-reduced-motion');
});

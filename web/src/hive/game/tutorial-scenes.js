// The help cards' small boards: a level and the order its caps are opened in, played in a loop (TutorialScene.tsx).
// The counts come from the honey (rules.js), so only the layout is written here. `hint`: an overlay shown throughout
// ('r' + the cell's x,y or 'l' + the line's index); `miss`: one wrong guess first, on that cell.

const all = (rows, ch) => rows.map((r) => r.replace(/[eE]/g, ch).replace(/[hH.]/g, '.'));

export const SCENES = {
  open: { w: 5, h: 2, rows: ['eHehe', 'hEheE'], open: [[0, 1], [2, 0], [2, 1], [3, 0], [4, 0], [3, 1]] },
  mistake: { w: 3, h: 2, rows: ['EhE', 'eEh'], miss: [1, 0], open: [[1, 0], [0, 1], [2, 1]] },
  count: { w: 3, h: 3, rows: ['heh', 'eEh', 'heh'], open: [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 1]] },
  radius: { w: 5, h: 5, rows: ['eheee', 'hehee', 'ehHhe', 'eeehe', 'eheee'], radius: [2, 2], hint: 'r2,2', open: [[1, 0], [0, 1], [1, 2], [3, 2], [3, 3], [1, 4]] },
  line: { w: 3, h: 4, rows: ['hee', 'eEh', 'hee', 'heE'], lines: [[0, 0, 's', '']], hint: 'l0', open: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  ring: { w: 3, h: 3, rows: ['hhe', 'hEe', 'Eee'], mark: { '1,1': 'c' }, open: [[0, 0], [1, 0], [0, 1], [2, 1], [1, 2], [2, 0]] },
  apart: { w: 3, h: 3, rows: ['heh', 'hEe', 'Ehe'], mark: { '1,1': 'a' }, open: [[0, 0], [2, 0], [0, 1], [1, 2], [1, 0], [2, 1]] },
  hidden: { w: 3, h: 2, rows: ['EeE', 'hEh'], mark: { '1,0': 'q' }, open: [[0, 1], [2, 1], [1, 0]] },
  lineRun: { w: 2, h: 5, rows: ['eE', 'hE', 'hE', 'hE', 'eE'], lines: [[0, 0, 's', 'c']], hint: 'l0', open: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  hole: { w: 2, h: 6, rows: ['hE', 'hE', 'eE', '.E', 'hE', 'eE'], lines: [[0, 0, 's', ''], [0, 4, 's', '']], hint: 'l1', open: [[0, 4], [0, 5], [0, 0], [0, 1], [0, 2]] },
};

/** The level of a scene (rules.js format). */
export function sceneLevel(id) {
  const s = SCENES[id];
  const marks = all(s.rows, 'n').map((r, y) => [...r].map((ch, x) => {
    if (s.mark?.[`${x},${y}`]) return s.mark[`${x},${y}`];
    if (s.radius && s.radius[0] === x && s.radius[1] === y) return 'r';
    return ch;
  }).join(''));
  return { w: s.w, h: s.h, rows: s.rows, marks, lines: s.lines ?? [] };
}

/** The pages of each help card: a scene and its line. */
export const CARDS = {
  basics: ['open', 'mistake'],
  count: ['count'],
  radius: ['radius'],
  line: ['line'],
  ring: ['ring', 'apart'],
  hidden: ['hidden'],
  lineRun: ['lineRun'],
  hole: ['hole'],
};

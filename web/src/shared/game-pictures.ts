// The games' icons and covers stay loaded: a picture no page shows is dropped by the browser and would be asked for
// again, and pop in, with the next page that has it.
import { loadGames, type Game } from './games';
import { onThemeChange, theme, type Theme } from './theme';

const kept = new Map<string, HTMLImageElement>();

function keep(games: Game[], t: Theme) {
  for (const g of games) for (const src of [g.picture, t === 'light' ? g.coverLight ?? g.cover : g.cover]) {
    if (!src || kept.has(src)) continue;
    const img = new Image();
    img.src = src;
    kept.set(src, img);
  }
}

/** Loads the pictures of every game, the covers for the theme shown (the other ones once it changes), and keeps them. */
export async function keepGamePictures() {
  const games = await loadGames();
  keep(games, theme());
  onThemeChange((t) => keep(games, t));
}

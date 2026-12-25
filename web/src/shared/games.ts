// The games there are (web/public/games.json): what each is called, its icon and pictures. Every page that lists games reads them here.
import { detectLang } from './i18n';

/** An entry of web/public/games.json. */
export type Game = {
  id: string; title: string; path: string; icon?: string; beta?: boolean;
  description?: string; /** a few words of it, for smaller screens */ short?: string;
  /** the small picture that stands for the game */
  picture?: string;
  /** the large picture (16:9), and the one with the light board; coverShift: px it is moved out to the right where the text lies over its left side */
  cover?: string; coverLight?: string; coverShift?: number;
  i18n?: Record<string, { title?: string; description?: string; short?: string }>;
};

const lang = detectLang();

/** All games; rejects when there is no list, for a page that is nothing without it (Home). */
export async function fetchGames(): Promise<Game[]> {
  const res = await fetch('/games.json');
  const list: unknown = res.ok ? await res.json() : null;
  if (!Array.isArray(list)) throw new Error('no list of games');
  return list;
}

/** All games, or none when there is no list: the other pages have something to show without it. */
export const loadGames = (): Promise<Game[]> => fetchGames().catch(() => []);

export const gameTitle = (g: Pick<Game, 'title' | 'i18n'>) => g.i18n?.[lang]?.title ?? g.title;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Finds by title: without regard to case and accents, anywhere in it; '' finds all. */
export function searchGames<T extends { name: string }>(list: T[], text: string): T[] {
  const wanted = plain(text.trim());
  return list.filter((g) => plain(g.name).includes(wanted));
}

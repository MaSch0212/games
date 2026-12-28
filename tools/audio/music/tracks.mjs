// The app's music: each file (web/public/audio/music/<name>.mp3) with its score (scores/) and, where one score makes
// several tracks, its MODE. Which place plays which: MUSIC in web/src/shared/audio.ts.
export const TRACKS = {
  'front-door': ['menu', 0], 'night-shift': ['crates', 0], 'six-sides': ['hive', 0], 'way-out': ['escape', 0], 'round-and-round': ['marbles', 0],
  'up-they-go': ['bubbles', 0], 'up-they-go-zen': ['bubbles', 1], 'up-they-go-rush': ['bubbles', 2],
  facets: ['jewels', 0], 'facets-zen': ['jewels', 1], 'facets-rush': ['jewels', 2],
};
/** The tracks named, or all; an unknown name ends the program. */
export function chosen(names) {
  const bad = names.filter((n) => !TRACKS[n]);
  if (bad.length) { console.error(`No such track: ${bad.join(', ')}. There are: ${Object.keys(TRACKS).join(', ')}`); process.exit(1); }
  return names.length ? names : Object.keys(TRACKS);
}

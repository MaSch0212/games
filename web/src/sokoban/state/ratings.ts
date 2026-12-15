// The players' ratings: which levels were rated on this device, and the votes still to be sent. Nothing identifies
// the player.
const KEY = 'games.sokoban.ratings.v1';
const SERVER_REFUSES = [400, 404, 413, 415]; // sending the same again cannot succeed
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Entry = { level: string; stars: number; rows: string[]; app: string };
type Data = { votes: Record<string, number>; queue: Entry[] };

let unsaved: Data | null = null; // what storage would not take

function read(): Data {
  if (unsaved) return unsaved;
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && typeof d.votes === 'object' && d.votes && Array.isArray(d.queue)) return d;
  } catch { /* blocked or broken */ }
  return { votes: {}, queue: [] };
}

function write(d: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    unsaved = null;
  } catch {
    unsaved = d;
  }
}

/** Endless levels from before permanent ids cannot be rated. */
export const canRate = (id: string) => UUID.test(id);

/** The stars given on this device, 0 if none. */
export const ratingOf = (id: string): number => read().votes[id] ?? 0;

/** How many levels were rated on this device. */
export const ratedCount = (): number => Object.keys(read().votes).length;

export function rate(level: { id: string; rows: string[] }, stars: number) {
  const d = read();
  if (d.votes[level.id]) return;
  d.votes[level.id] = stars;
  d.queue.push({ level: level.id, stars, rows: level.rows, app: __APP_VERSION__ });
  write(d);
  void flush();
}

async function send() {
  for (let entry = read().queue[0]; entry; entry = read().queue[0]) {
    let status: number;
    try {
      status = (await fetch('/api/ratings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry) })).status;
    } catch {
      return;
    }
    // anything else (server trouble, a login page in between) may work later
    if (status !== 204 && !SERVER_REFUSES.includes(status)) return;
    const d = read();
    d.queue = d.queue.filter((e) => e.level !== entry.level);
    write(d);
  }
}

let sending: Promise<void> | null = null;

/** Sends the waiting votes, oldest first. */
export function flush(): Promise<void> {
  sending ??= send().finally(() => { sending = null; });
  return sending;
}

/** Sends now, when the network returns and when the app comes to the front. */
export function watchOutbox() {
  window.addEventListener('online', () => void flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void flush(); });
  void flush();
}

// Hive's legacy levels (core/legacy.js): the campaign, the daily challenges and the holiday levels from before the
// difficulty was reworked. They play as they were, under the ids they had, so the results on them are simply there
// (state/save.ts keeps results by id). The campaign's 710 come with the app as a file of their own, loaded when the
// Legacy view or one of its levels opens; the daily and holiday levels were made by the server, which keeps them
// (server/internal/daily/hive.go) and serves them in one list, kept on the device like the other server lists.
import { createSignal } from 'solid-js';
import { labelOf } from '../core/legacy.js';
import type { HiveLevel } from '../levels';
import { isHiveLevel } from './server-level';

export type LegacyGroup = 'campaign' | 'daily' | 'holiday';
/** no: the level's place in its list, from 1 (a holiday level: its number in the holiday). */
export type LegacyLevel = HiveLevel & { group: LegacyGroup; no: number };

type Bare = Omit<HiveLevel, 'label'>;
const made = (l: Bare, group: LegacyGroup, no: number): LegacyLevel => ({ ...l, label: labelOf(l), group, no });

const [campaign, setCampaign] = createSignal<LegacyLevel[]>([]);
let campaignLoad: Promise<LegacyLevel[]> | null = null;
/** The legacy campaign in its old order; empty until loaded. */
export const legacyCampaign = campaign;
export function loadLegacyCampaign(): Promise<LegacyLevel[]> {
  campaignLoad ??= import('../../../../server/internal/catalog/data/hive-legacy.json').then((m) => {
    const list = (m.default as Bare[]).map((l, i) => made(l, 'campaign', i + 1));
    setCampaign(list);
    return list;
  }, (e) => { campaignLoad = null; throw e; }); // (offline and not stored yet: the next visit tries again)
  return campaignLoad;
}

const KEY = 'games.hive.legacy.v1';
type Served = { daily: Bare[]; holidays: Bare[] };
const isDaily = (x: unknown) => isHiveLevel(x) && typeof x.date === 'string';
const isHoliday = (x: unknown) => isHiveLevel(x) && typeof x.holiday === 'string' && Number.isInteger(x.year) && Number.isInteger(x.n);
const checked = (x: unknown): Served | null => {
  const s = x as Served;
  return s && Array.isArray(s.daily) && Array.isArray(s.holidays) ? { daily: s.daily.filter(isDaily), holidays: s.holidays.filter(isHoliday) } : null;
};
const read = (): Served => {
  try { return checked(JSON.parse(localStorage.getItem(KEY)!)) ?? { daily: [], holidays: [] }; } catch { return { daily: [], holidays: [] }; }
};
const [served, setServed] = createSignal<Served>(read());
let asking: Promise<void> | null = null, state: 'ok' | 'offline' = 'ok';
/** Asks the server for its legacy levels (the list on the device stays when it cannot be reached). */
export function refreshLegacy(): Promise<void> {
  asking ??= (async () => {
    state = 'offline';
    try {
      const res = await fetch('/api/hive/legacy', { cache: 'no-store' });
      const got = res.ok ? checked(await res.json()) : null;
      if (!got) return;
      state = 'ok';
      setServed(got);
      try { localStorage.setItem(KEY, JSON.stringify(got)); } catch { /* storage full or unavailable */ }
    } catch { /* offline */ }
  })().finally(() => { asking = null; });
  return asking;
}

/** The legacy daily challenges, the oldest first. */
export const legacyDaily = () => [...served().daily].sort((a, b) => (a.date! < b.date! ? -1 : 1)).map((l, i) => made(l, 'daily', i + 1));

export type LegacyHoliday = { holiday: string; year: number; levels: LegacyLevel[] };
/** The legacy holiday levels by holiday, the oldest holiday first, each in its order. */
export function legacyHolidays(): LegacyHoliday[] {
  const out: LegacyHoliday[] = [];
  for (const l of served().holidays) {
    let set = out.find((s) => s.holiday === l.holiday && s.year === l.year);
    if (!set) out.push((set = { holiday: l.holiday!, year: l.year!, levels: [] }));
    set.levels.push(made(l, 'holiday', l.n!));
  }
  for (const s of out) s.levels.sort((a, b) => a.no - b.no);
  return out.sort((a, b) => (a.levels[0].from ?? '') < (b.levels[0].from ?? '') ? -1 : 1);
}

/** The list a legacy level belongs to, in play order. */
export function legacyListOf(l: LegacyLevel): LegacyLevel[] {
  if (l.group === 'campaign') return campaign();
  if (l.group === 'daily') return legacyDaily();
  return legacyHolidays().find((s) => s.holiday === l.holiday && s.year === l.year)?.levels ?? [];
}

/** A legacy level by its id: of the campaign, else of the server's (from the device, else asked for). Throws when a list it may be in did not load. */
export async function findLegacy(id: string): Promise<LegacyLevel | null> {
  let missing = false;
  const own = (await loadLegacyCampaign().catch((): LegacyLevel[] => { missing = true; return []; })).find((l) => l.id === id);
  if (own) return own;
  const among = () => [...legacyDaily(), ...legacyHolidays().flatMap((s) => s.levels)].find((l) => l.id === id) ?? null;
  const known = among();
  if (known) return known;
  await refreshLegacy();
  const found = among();
  if (!found && (missing || state === 'offline')) throw new Error('offline');
  return found;
}

// The outfits of Pim, the character of every game (pushing boxes in Sokoban, loading the cannon in Bubbles). Each
// holiday has one: Pim wears it on those days, and winning a level in any game then keeps it in
// the wardrobe for good, to wear any day. What is in the wardrobe is saved with the progress (as "seen" entries, which
// sync with the account); what is worn is a choice of this device.
import { createSignal } from 'solid-js';
import { holiday, type HolidayId } from '../../shared/holiday';
import { save as defaultSave, type Save } from './save';

export type Outfit = 'santa' | 'party' | 'bunny' | 'jester' | 'hearts' | 'witch' | 'disguise';
export const OUTFIT_OF: Record<HolidayId, Outfit> = {
  christmas: 'santa', newyear: 'party', easter: 'bunny', carnival: 'jester', valentine: 'hearts', halloween: 'witch', aprilfools: 'disguise',
};
/** In the order of the year. */
export const OUTFITS: Outfit[] = ['party', 'hearts', 'jester', 'disguise', 'bunny', 'witch', 'santa'];
const seenKey = (o: Outfit) => `outfit-${o}`;

/** 'auto': the holiday's outfit on its days, nothing on others; 'none'; or an outfit from the wardrobe. */
export type OutfitChoice = 'auto' | 'none' | Outfit;
const KEY = 'games.sokoban.outfit';

function read(): OutfitChoice {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'none' || (OUTFITS as string[]).includes(v ?? '')) return v as OutfitChoice;
  } catch { /* storage unavailable */ }
  return 'auto';
}
const [choice, setChoiceSignal] = createSignal<OutfitChoice>(read());
export const outfitChoice = choice;
export function setOutfitChoice(c: OutfitChoice) {
  try {
    if (c === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch { /* storage unavailable */ }
  setChoiceSignal(c);
}

export function createWardrobe(save: Save = defaultSave) {
  const has = (o: Outfit) => save.seen(seenKey(o));
  return {
    has,
    /** The outfits in the wardrobe, in the order of the year. */
    owned: () => OUTFITS.filter(has),
    /** After a win: the holiday's outfit goes into the wardrobe. Returns it when it is new there. */
    earn(h: HolidayId | null): Outfit | null {
      if (!h) return null;
      const o = OUTFIT_OF[h];
      if (has(o)) return null;
      save.markSeen([seenKey(o)]);
      return o;
    },
    /** What the player wears now. */
    worn(c: OutfitChoice = choice(), h: HolidayId | null = holiday()): Outfit | null {
      if (c === 'none') return null;
      if (c === 'auto') return h ? OUTFIT_OF[h] : null;
      return has(c) ? c : h ? OUTFIT_OF[h] : null;
    },
  };
}

export const wardrobe = createWardrobe();

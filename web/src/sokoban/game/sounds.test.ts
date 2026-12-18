import engine from '../core/engine.js?raw'; // the source, to see what it can do
import { describe, expect, it } from 'vitest';
import { K, parseLevel, step } from '../core/engine.js';
import { EVENT_SOUNDS, moveSounds, TILE_SOUNDS } from './sounds';


/** Every name a move's event (or an entry of ev.carried) can get, read from the engine's source. */
function eventNames() {
  const names = new Set<string>();
  for (const m of engine.matchAll(/\bev\.(\w+)\s*(?:=(?!=)|\|\|=)/g)) names.add(m[1]);
  for (const m of engine.matchAll(/\b(?:ev|e)\[(.*?)\]\s*=\s*true/g)) for (const s of m[1].matchAll(/'(\w+)'/g)) names.add(s[1]);
  for (const table of ['CARRY_EV', 'DOOR_MECH']) {
    const def = engine.match(new RegExp(`const ${table} = ([^;]*);`))![1];
    for (const s of def.matchAll(/'(\w+)'/g)) names.add(s[1]);
  }
  return [...names];
}

describe('sokoban sounds', () => {
  it('has a sound, or a reason for none, for every event a move can carry', () => {
    const names = eventNames();
    expect(names).toEqual(expect.arrayContaining(['push', 'key', 'lock', 'magnet', 'slide', 'belt', 'door', 'alldoor']));
    const missing = names.filter((n) => !(n in EVENT_SOUNDS));
    expect(missing, 'add these to EVENT_SOUNDS in sounds.ts (see docs/audio.md)').toEqual([]);
  });

  it('says how every tile is heard', () => {
    expect(Object.keys(TILE_SOUNDS).sort(), 'add the new tile to TILE_SOUNDS in sounds.ts').toEqual(Object.keys(K).sort());
  });

  it('plays a pickup where the player takes a key, a ding where the box reaches its target', () => {
    const L = parseLevel(['#######', '#@k$.##', '#######']);
    const S = L.start;
    const a = step(L, S, 3)!; // right, onto the key
    expect(moveSounds(L, S, a.state, a.ev, 0.1).map((s) => s.id)).toEqual(['step', 'pickup']);
    const b = step(L, a.state, 3)!; // push the box onto its target
    expect(moveSounds(L, a.state, b.state, b.ev, 0.1).map((s) => s.id)).toEqual(['push', 'target']);
  });

  it('hears a door open when a plate is stepped on', () => {
    const L = parseLevel(['######', '#@x X#', '######']);
    const r = step(L, L.start, 3)!;
    expect(moveSounds(L, L.start, r.state, r.ev, 0).map((s) => s.id)).toContain('open');
  });
});

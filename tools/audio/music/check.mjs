// Checks scores before they are rendered (a second for all): lengths, levels, and tune notes that rub against the chord.
// node tools/audio/music/check.mjs [track …]
import { readScore } from './score.mjs';
import { chosen } from './tracks.mjs';
for (const t of chosen(process.argv.slice(2))) {
  const s = readScore(t), sec = Math.round(s.bars / s.cps);
  console.log(`${t}: ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}, ${s.bars} bars, ${s.parts.join(' ')}`);
  for (const p of s.problems) { console.log(`  ! ${p}`); process.exitCode = 1; }
}

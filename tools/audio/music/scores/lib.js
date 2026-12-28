// What the tracks (the other files here) share, for Strudel. To play one at strudel.cc: paste const MODE = 0, this file and the track.
// Instruments: made by Strudel, or recorded and CC0 (the VCSL library). A tune is a row of sections of eight bars. Each has a
// chord plan (progs), tunes, and for every instrument how loud it is in each section (0: silent).
// Everything is written in F major's notes, whatever chord it rests on; shift moves a piece to its key.
samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json')

const midi = (n) => { const m = n.match(/^([a-g])([b#]?)(\d)$/); return 12 * (+m[3] + 1) + { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) }
// the bass and four notes above it
const CHORDS = Object.fromEntries(Object.entries({
  Dm: 'd2 f3 a3 c4 d4', Bb: 'bb1 f3 bb3 c4 d4', F: 'f2 f3 a3 c4 g4', C: 'c2 e3 g3 c4 d4', Gm: 'g1 f3 bb3 c4 d4', Am: 'a1 e3 g3 c4 d4',
  Cs: 'c2 f3 g3 bb3 d4', Fa: 'a1 f3 a3 c4 g4', Bl: 'bb1 f3 bb3 d4 e4', A7: 'a1 e3 g3 c#4 e4', D: 'd2 d3 a3 d4 e4', Gd: 'g1 d3 g3 bb3 f4',
}).map(([k, v]) => [k, v.split(' ').map(midi)]))

const piece = ({ shift = 0, unit = 8, form, progs, tunes = {} }) => {
  const names = form.split(' '), bars = names.flatMap((k) => progs[k].split(' ')).map((k) => CHORDS[k])
  // one pattern a bar: f(chord, section, bar of the section) gives its notes in Strudel's notation, or nothing
  const eachBar = (f) => note(slowcat(...bars.map((c, i) => { const m = f(c.map((n) => n + shift), Math.floor(i / 8), i % 8); return m ? mini(m) : silence })))
  const per = (levels) => slowcat(...levels.map((x) => pure(x))).slow(8)
  // chord notes in an order: 1 to 4, 5 to 8 an octave up, 0 a rest; several orders take turns by section
  const pulse = (orders, levels) => eachBar((c, s, b) => { const o = orders[(s + (orders.length > 2 && b > 5 ? 1 : 0)) % orders.length]; return levels[s] && o.split(' ').map((k) => (k === '0' ? '~' : k > 4 ? c[k - 4] + 12 : c[+k])).join(' ') }).velocity(per(levels))
  const chords = (levels) => eachBar((c, s) => levels[s] && '[' + c.slice(1).join(',') + ']').velocity(per(levels))
  // the bass plays one of these: r the root, o its octave
  const bass = (styles, levels) => eachBar((c, s) => levels[s] && styles[s % styles.length].replaceAll('r', c[0]).replaceAll('o', c[0] + 12)).velocity(per(levels))
  // a tune by section: '-' none, 'a' as written, 'a.' only its long notes, 'a+' with a second voice below, 'a^' an octave up
  const sing = (plan) => eachBar((c, s, b) => {
    const [, name, how] = plan.split(' ')[s].match(/^(-|\w+)(.*)$/)
    if (name === '-') return null
    const parts = tunes[name].split('|')[b].trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [n === '-' ? null : midi(n) + shift + (how.includes('^') ? 12 : 0), 2 * d] })
    const long = Math.min(unit / 2, Math.max(...parts.map((p) => p[1])))
    return parts.map(([n, d], i) => {
      if (n === null || (how.includes('.') && d < long)) return '~@' + d
      const below = c.slice(1).flatMap((k) => [k, k - 12, k + 12]).filter((k) => n - k >= 3 && n - k <= 9).sort((x, y) => y - x)[0]
      return (how.includes('+') && d > 2 && below ? '[' + n + ',' + below + ']' : n) + '@' + d
    }).join(' ')
  })
  return { eachBar, per, pulse, chords, bass, sing }
}
const human = (x) => x.nudge(rand.range(0, 0.009))
const echo = (x, time, much = .3) => x.delay(much).delaytime(time).delayfeedback(.45)
const hall = (x, much = .5, size = 5) => x.room(much).roomsize(size)

// recorded; the seven with octave() sound an octave above the note they are given, so they get it an octave lower
const octave = (x) => x.sub(note(12))
const grand = (x, bright = 3000) => hall(human(x).s("steinway").clip(1.3).release(.5).lpf(bright).postgain(.6))
const upright = (x) => hall(human(x).s("kawai").clip(1.2).release(.4).lpf(2000).pan(.38), .4, 4)
const epiano = (x) => hall(human(x).s("fmpiano").clip(1.2).release(.5).lpf(3200), .45, 4)
const vibes = (x) => hall(human(octave(x)).s("vibraphone_soft").clip(1.8).release(.7).postgain(.7))
const chimes = (x) => hall(human(octave(x)).s("handchimes").clip(1.6).release(.9).lpf(5000), .6, 6)
const woods = (x) => hall(human(octave(x)).s("marimba").postgain(8).clip(3).release(.4), .35, 3)
const harp = (x) => hall(human(octave(x)).s("folkharp").clip(3).release(.6).lpf(4800), .45, 4)
const flute = (x) => hall(octave(x).s("ocarina").clip(1).attack(.05).release(.18).lpf(2600).postgain(.6), .6, 6)
const strum = (x) => hall(human(octave(x)).s("strumstick").clip(1.8).release(.5).lpf(3000).postgain(.8), .4, 4)
const psaltery = (x) => hall(human(octave(x)).s("psaltery_pluck").clip(1.5).release(.5).lpf(4200).postgain(.8), .5, 5)
// electronic
const saws = (x, open) => x.s("sawtooth").attack(.004).decay(.16).sustain(.08).release(.1).lpf(open).lpenv(1.6).lpdecay(.11).lpq(3)
const glass = (x, ring = .5) => x.s("sine").fm(1.4).fmh(3).fmdecay(.13).fmsustain(.1).attack(.004).decay(ring).sustain(0)
const round = (x, ring = .22) => x.s("triangle").attack(.004).decay(ring).sustain(0).lpf(1800)
const pad = (x, open, slow = .7) => hall(x.s("supersaw").unison(3).detune(.15).spread(.8).attack(slow).release(1.6).lpf(open).hpf(160).postgain(.3), .7, 6)
const low = (x) => x.s("triangle").attack(.012).release(.12).lpf(420).clip(.92).distort(.2).postgain(.8)
const hats = (p, d = .03) => s(p).attack(.002).decay(d).sustain(0).hpf(7500).postgain(1.5)
const kick = (p) => s(p).decay(.2).lpf(480).postgain(.8)
const snap = (p) => s(p).attack(.002).decay(.09).sustain(0).bpf(1700).bpq(1).room(.45).roomsize(4)

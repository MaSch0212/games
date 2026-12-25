// Jewels, "Facets": cool light on cut stone. It leans on A minor and F (played a semitone down), clear bells that fall from facet to
// facet, wide echoes. One file for three tracks: put const MODE = 0 before it: 0 the game (120 beats a minute, 3:44), 1 Zen (76, no drums, 3:47), 2 Rush (144, 3:33).
const T = [120, 76, 144][MODE], Q = 60 / T, CPS = T / 240, BARS = [112, 72, 128][MODE], zen = MODE === 1, rush = MODE === 2
const pick = (...x) => x[MODE]
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: -1,
  form: pick('A A B A C A B C A B A C B A', 'A A B C A C B A A', 'A A B A C A B A C B A A C B A A'),
  progs: { A: 'Am Am F F C C Dm Dm', B: 'Bb Bb C C Am Am Dm Dm', C: 'F C Dm Bb F C Bb Bb' },
  tunes: {
    a: 'e4:1 c5:1 a4:1 e4:3 -:2 | g4:3 e4:5 | c5:1 a4:1 f4:1 c4:3 -:2 | a4:3 f4:5 | c5:1 g4:1 e4:1 c4:3 -:2 | g4:3 d4:5 | a4:1 f4:1 d4:1 a3:3 -:2 | f4:3 e4:5',
    b: 'd4:3 f4:3 a4:2 | bb4:6 a4:2 | g4:3 e4:3 c4:2 | g4:6 -:2 | c4:3 e4:3 g4:2 | a4:6 g4:2 | f4:3 e4:3 d4:2 | a4:6 -:2',
    c: 'a4:4 c5:4 | g4:4 e4:4 | f4:4 a4:4 | d4:6 f4:2 | a4:4 c5:2 a4:2 | g4:4 c5:4 | bb4:4 a4:2 f4:2 | d4:6 -:2',
    d: 'c5:.5 a4:.5 e4:.5 c4:.5 a4:2 e4:4 | g4:2 a4:1 g4:1 e4:4 | c5:.5 a4:.5 f4:.5 c4:.5 a4:2 f4:4 | g4:2 a4:1 g4:1 f4:4 | c5:.5 g4:.5 e4:.5 c4:.5 g4:2 e4:4 | d4:2 e4:1 g4:1 c5:4 | a4:.5 f4:.5 d4:.5 a3:.5 f4:2 d4:4 | e4:2 f4:1 e4:1 d4:4',
  },
})
const beat = pick([0, .5, .7, .8, .35, .9, .9, .4, .95, 1, 1, .4, .9, .4], [0], [.4, .85, .9, 1, .5, 1, 1, 1, .5, .95, 1, 1, .5, 1, 1, .6])
const stems = {
  lead: echo(chimes(sing(pick('- a - d - a+ - - d+ - a - - a.', '- a. - - a - - a. -', '- a - d - a+ - d+ - - a d+ - - d+ a')).velocity("[1 .74 .82 .76 .92 .74 .82 .76]".mul(pick(.9, .75, 1))), pick(1, 1, 1)), Q * .75, .4),
  piano: echo(grand(sing(pick('- - b - c - b+ c. - b - c+ b+ -', '- - b. c. - c b. - -', '- - b - c - b+ - c+ b - - c b+ - -')).velocity(pick(.88, .7, .98)), pick(3000, 2100, 3900)), Q * 1.5, .24),
  // light on the facets: quick high notes, soft, from side to side
  glints: echo(glass(pulse(zen ? ['5 0 0 0 3 0 0 0 4 0 0 0 2 0 0 0', '3 0 0 0 5 0 0 0 2 0 0 0 4 0 0 0'] : ['5 0 3 0 4 2 0 3 5 0 4 0 3 2 0 4', '4 0 5 3 0 2 4 0 3 5 0 4 2 0 3 0', '5 3 0 4 0 3 2 0 5 0 3 4 0 2 0 3'], pick([.8, .7, .75, .75, .8, .8, .8, .85, .85, .85, .9, .85, .9, .8], [.8, .7, .75, .8, .7, .8, .75, .7, .8], [.8, .75, .8, .8, .8, .9, .85, .9, .85, .9, .9, .95, .8, .95, 1, .8])), pick(.35, .9, .25)).pan(sine.range(.15, .85).slow(1.7)), Q * .75, .5).room(.55).roomsize(6).lpf(4200),
  pulse: saws(pulse(['1 3 2 3 1 4 2 3 1 3 2 4 1 3 2 3', '1 2 3 1 2 3 1 2 4 1 2 3 1 2 3 2'], pick([0, .6, .7, .75, .6, .85, .85, .6, .9, .9, 1, .6, .9, .5], [0, 0, 0, 0, 0, 0, 0, 0, 0], [.6, .75, .85, .9, .7, .95, .95, 1, .7, .95, 1, 1, .7, 1, 1, .7])), per(pick([450, 550, 700, 800, 650, 1000, 1100, 700, 1200, 1300, 1500, 800, 1300, 500], Array(9).fill(500), [600, 800, 1000, 1200, 900, 1500, 1600, 1800, 1000, 1700, 1900, 2100, 1100, 2000, 2200, 1000]))).pan(.45).room(.3).roomsize(3),
  pad: pad(chords(pick([1, .85, .9, .85, 1.05, .85, .9, 1.1, .9, .95, .95, 1.1, .95, 1], [1, .95, 1, 1.05, .95, 1.05, 1, .95, 1], [.9, .8, .85, .85, 1.05, .85, .9, .85, 1.05, .9, .9, .9, 1.05, .9, .9, 1])),
    per(pick([800, 900, 1200, 1200, 1500, 1400, 1600, 1300, 1700, 1800, 2000, 1500, 1800, 800], [700, 800, 1000, 1200, 900, 1200, 1100, 900, 700], [900, 1100, 1300, 1500, 1700, 1700, 1900, 1900, 1600, 1900, 2100, 2200, 1700, 2100, 2300, 1100])), zen ? 1.5 : .6),
  low: low(bass(zen ? ['r@8'] : rush ? ['[~ r]*4', 'r@3 r@3 o@2', '[r o]*4'] : ['r@8', 'r@3 r@3 r@2', '~ r@3 r@3 r'], pick([0, .75, .85, .9, .7, .95, .95, .7, .95, 1, 1, .75, .95, .6], [0, .6, .65, .65, .6, .7, .65, .6, .5], [.7, .9, .95, .95, .75, 1, 1, 1, .75, 1, 1, 1, .75, 1, 1, .8]))),
  ...(zen ? {} : { kit: stack(kick(rush ? "sbd*4" : "[sbd ~ ~ ~ sbd ~ ~ sbd]").velocity(rush ? .62 : "[.55 ~ ~ ~ .5 ~ ~ .3]"), hats("[~ white]*4", rush ? .05 : .035).velocity("[.45 .6]*2").pan(.6), hats("white*16", .015).velocity("[.2 .1 .15 .12]*4").pan(sine.range(.3, .7).slow(1.3)), snap("[~ pink ~ pink]").velocity(rush ? .65 : .45)).mul(velocity(per(beat))) }),
}
const levels = { lead: -21.5, piano: -21.5, glints: pick(-28.5, -28.5, -29), pulse: pick(-27.5, -99, -26.5), pad: pick(-25.5, -24.5, -26), low: pick(-24, -26, -23), kit: pick(-28, -99, -25) }
// how loud each part is, which follows from the levels above (LUFS)
const mix = [
  { glints: 0.35, kit: 0.67, lead: 1.10, low: 0.60, pad: 0.48, piano: 0.73, pulse: 0.66 },
  { glints: 0.58, lead: 2.29, low: 0.65, pad: 0.62, piano: 1.38 },
  { glints: 0.32, kit: 0.60, lead: 0.75, low: 0.60, pad: 0.49, piano: 0.65, pulse: 0.60 },
][MODE]
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

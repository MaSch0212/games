// Escape, "Way out": it begins shut in, two notes and a low hum, and opens section by section into wide F major. D (no third at
// first), 112 beats a minute, 3:51. Things that glide: notes that slip into place, a clay flute that calls from outside. No clock.
const CPS = 112 / 240, BARS = 104, Q = 60 / 112
const { eachBar, per, pulse, chords, bass, sing } = piece({
  form: 'A A B A C D A B D C D D A',
  progs: { A: 'D D D D Bb Bb D D', B: 'Gm Gm Dm Dm Bb Bb Am Am', C: 'Dm C Bb Bb Dm C Gm Gm', D: 'F F C C Bb Bb C C' },
  tunes: {
    a: '-:2 a3:2 d4:4 | -:8 | -:2 a3:2 e4:4 | d4:6 -:2 | -:2 d4:2 f4:4 | -:8 | e4:2 d4:2 a3:4 | d4:6 -:2',
    b: 'bb3:2 d4:2 g4:3 a4:1 | bb4:6 a4:2 | a4:2 f4:2 d4:4 | -:4 e4:2 f4:2 | f4:2 d4:2 bb3:4 | d4:2 f4:2 bb4:4 | g4:4 e4:4 | c4:6 -:2',
    c: 'd4:1 e4:1 f4:2 a4:4 | g4:2 e4:2 c4:4 | d4:1 f4:1 a4:2 bb4:4 | a4:2 f4:2 d4:4 | d4:1 e4:1 f4:2 a4:4 | c5:2 g4:2 e4:4 | bb4:2 a4:2 g4:4 | d4:6 -:2',
    d: 'f4:2 a4:2 c5:4 | a4:2 g4:2 f4:4 | g4:2 e4:2 c4:4 | e4:6 g4:2 | f4:2 a4:2 d5:4 | c5:2 bb4:2 a4:4 | g4:4 c5:4 | g4:6 -:2',
    y: '-:8 | a4:3 g4:1 d4:4 | -:8 | -:4 a4:4 | -:8 | f4:3 a4:1 d4:4 | -:8 | -:4 e4:4',
  },
})
const beat = [0, 0, .5, .6, .75, .9, .3, .7, .95, .85, 1, 1, .3]
const stems = {
  lead: echo(grand(sing('- a b - c d+ a - - c+ d+ - a.').velocity(per([1, .8, .85, 1, .9, .95, .7, 1, 1, .95, 1, 1, .7])), 2900), Q * 1.5, .28),
  second: echo(epiano(sing('- - - a+ - - - b+ d - - d+ -').velocity(.88)), Q * .75, .28),
  outside: echo(flute(sing('y - - y - - y - - - - y y').velocity(per([.8, 1, 1, .7, 1, 1, .8, 1, 1, 1, 1, .7, .8]))).pan(.64), Q * 1.5, .35),
  // blocks that slide: a note that slips up or down into its place
  slides: echo(eachBar((c, s, b) => (s === 0 && b < 4 ? null : ['X@3 ~ Y@3 ~', '~@2 Y@2 ~ X@3', 'Y@3 ~@2 X@3', '~ X@3 ~ Z@3'][(b + s) % 4].replaceAll('X', c[2]).replaceAll('Y', c[3]).replaceAll('Z', c[4]))).s("triangle").penv("<-5 5 -3 7>").pattack(.09).attack(.012).decay(.32).sustain(.1).release(.15).lpf(1500).velocity(per([.6, .7, .7, .8, .8, .85, .7, .8, .9, .9, .95, .95, .7])).pan("<.3 .7 .4 .6>"), Q * .75, .35).room(.45).roomsize(4),
  pulse: echo(saws(pulse(['1 0 0 2 0 0 1 0 2 0 0 1 0 0 2 0', '1 2 0 1 3 0 2 1 0 3 1 0 2 3 0 2', '1 3 2 0 4 3 1 0 2 4 3 0 1 4 2 3'], [0, .6, .7, .75, .8, .9, .55, .8, .9, .9, 1, 1, .5]), per([300, 340, 460, 560, 800, 1200, 420, 800, 1300, 1200, 1700, 1900, 360])).pan(sine.range(.35, .65).slow(3.7)), Q * .75, .32).room(.3).roomsize(3),
  pad: pad(chords([.9, .9, .9, .9, .95, 1.05, 1, .9, 1.05, 1, 1.1, 1.1, 1]), per([340, 420, 600, 650, 1000, 1700, 480, 900, 1800, 1400, 2200, 2500, 400]), 1),
  low: low(bass(['r@8', 'r@7 ~', 'r@5 r@3', 'r@3 r@3 r@2', 'r@3 r@3 o@2'], [.7, .75, .85, .85, .9, 1, .7, .9, 1, .95, 1, 1, .7])),
  kit: stack(kick("[sbd ~ ~ ~ ~ sbd ~ ~]").velocity("[.62 ~ ~ ~ ~ .42 ~ ~]"), hats("[~ white]*4", .03).velocity("[.4 .52]*2").pan(.6), s("shaker_small*8").n("[4 6]*4").velocity("[.5 .25 .4 .25]*2").hpf(2800).pan(.38).postgain(2.4), snap("[~ ~ pink ~]").velocity(.55)).mul(velocity(per(beat))),
}
const levels = { lead: -21.5, second: -22, outside: -27, slides: -28, pulse: -27, pad: -25, low: -24, kit: -28.5 }
// how loud each part is, which follows from the levels above (LUFS); written by mix.mjs
const mix = { kit: 0.62, lead: 0.75, low: 0.56, outside: 1.08, pad: 0.60, pulse: 0.82, second: 1.16, slides: 0.97 }
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

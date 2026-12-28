// Marbles, "Round and round": a small machine that turns by itself. C with a flat seventh (played three semitones down), 100
// beats a minute, 3:50. The tune begins with three notes alike, as three marbles fill a tray; under it two gears, of three
// and of five teeth, turn against the bar and meet anew each time. A strumstick (plucked steel on wood), answered by the grand piano.
const CPS = 100 / 240, BARS = 96, Q = 60 / 100
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: -3,
  form: 'A A B A C A B C A B A A',
  progs: { A: 'C C Gm F C C Bb F', B: 'Am Am Bb Bb F F Gm C', C: 'Dm Dm Bb Bb F F Gm Gm' },
  tunes: {
    a: 'g4:1 g4:1 g4:2 e4:4 | d4:2 e4:1 d4:1 c4:4 | bb4:1 a4:1 g4:2 d4:4 | f4:2 g4:1 a4:1 c4:4 | g4:1 g4:1 g4:2 c5:2 g4:2 | e4:2 d4:2 g3:4 | d4:1 d4:1 d4:2 f4:4 | a4:2 g4:6',
    b: 'e4:3 g4:1 a4:4 | g4:2 e4:2 c4:4 | d4:1 d4:1 d4:2 f4:4 | bb4:2 a4:2 f4:4 | a4:3 g4:1 c4:4 | f4:2 g4:2 a4:4 | bb4:2 g4:2 d4:4 | e4:2 d4:2 c4:4',
    c: 'a4:6 f4:2 | d4:8 | f4:6 d4:2 | bb3:8 | c4:4 f4:4 | a4:6 g4:2 | bb4:4 g4:4 | d4:6 -:2',
    d: 'g4:1 g4:1 g4:1 e4:1 d4:1 e4:1 c4:2 | d4:1 e4:1 g4:2 c4:4 | bb4:1 a4:1 g4:1 f4:1 d4:4 | f4:1 g4:1 a4:1 g4:1 f4:1 d4:1 c4:2 | g4:1 a4:1 g4:1 e4:1 c5:2 g4:2 | e4:1 d4:1 c4:1 d4:1 g3:4 | bb3:1 d4:1 f4:1 g4:1 f4:4 | a4:2 g4:1 f4:1 g4:4',
  },
})
const beat = [0, .45, .65, .8, .3, .85, .95, .35, .9, 1, 1, .4]
// a gear: a tooth every few eighths, whatever the bar is; each tooth takes the next note of the chord
const gear = (teeth, notes) => eachBar((c, s, b) => Array.from({ length: 8 }, (_, k) => { const i = (s % 2) * 64 + b * 8 + k; return i % teeth ? '~' : notes(c)[(i / teeth) % notes(c).length] }).join(' '))
const stems = {
  lead: echo(strum(sing('- a - d - a+ b - d - a+ a.').velocity(per([1, .85, 1, .9, 1, .95, .95, 1, 1, 1, 1, .75]))), Q * .75, .24),
  piano: echo(grand(sing('- - b - c. a. - c+ - b+ a. -').velocity(per([1, 1, .85, 1, .75, .7, 1, .85, 1, 1, .8, 1])), 2600), Q * 1.5, .22),
  gears: echo(psaltery(gear(3, (c) => [c[2], c[4], c[3], c[1] + 12])).velocity(per([.8, .75, .8, .8, .65, .85, .85, .7, .9, .95, 1, .8])).pan(.34), Q * .5, .25),
  cogs: echo(woods(gear(5, (c) => [c[1], c[3], c[2]])).velocity(per([0, .6, .7, .8, .55, .85, .9, .6, .9, 1, 1, .5])).pan(.68), Q * .75, .25),
  // a few marbles that run down and come to rest, now and then
  roll: echo(glass(eachBar((c, s, b) => (b % 4 === 3 && s > 0 ? '~@8 X ~ Y ~ Z Z ~ Z'.replaceAll('X', c[4] + 12).replaceAll('Y', c[3] + 12).replaceAll('Z', c[2] + 12) : null)), .22).velocity(rand.range(.5, 1)).pan(sine.range(.25, .75).slow(5)), Q * .75, .35).room(.5).roomsize(4).lpf(3600),
  pulse: saws(pulse(['1 0 2 1 0 3 1 0 2 0 1 3 0 2 1 0', '1 2 0 1 3 0 2 1 0 4 1 0 3 2 0 1', '1 0 1 3 0 1 2 0 1 0 4 1 0 3 0 2'], [.6, .6, .75, .8, .6, .85, .9, .65, .95, 1, 1, .55]), per([320, 400, 560, 680, 460, 820, 1000, 560, 1150, 1350, 1600, 380])).pan(sine.range(.38, .62).slow(3.3)).room(.28).roomsize(3),
  pad: pad(chords([1, .85, .9, .85, 1.1, .85, .9, 1.1, .9, .95, 1, 1]), per([480, 600, 850, 900, 1000, 1100, 1300, 1000, 1400, 1600, 1900, 600]), .9),
  low: low(bass(['r@8', 'r@5 r@3', 'r@3 r@3 r@2', 'r@3 r@2 o@3'], [.5, .75, .85, .9, .7, .95, .95, .7, .95, 1, 1, .7])),
  kit: stack(kick("[sbd ~ ~ ~ sbd ~ ~ ~]").velocity("[.58 ~ ~ ~ .42 ~ ~ ~]"), s("shaker_small*8").n("[4 6 5 7]*2").velocity("[.3 .5 .25 .45]*2").hpf(2800).pan(.6).postgain(2.4), hats("[~ white]*4", .025).velocity("[.3 .42]*2").pan(.42), snap("[~ ~ ~ pink]").velocity(.45)).mul(velocity(per(beat))),
}
const levels = { lead: -21.5, piano: -21.5, gears: -26, cogs: -28.5, roll: -32, pulse: -28, pad: -25.5, low: -24, kit: -28.5 }
// how loud each part is, which follows from the levels above (LUFS); written by mix.mjs
const mix = { cogs: 5.50, gears: 3.05, kit: 0.72, lead: 1.50, low: 0.63, pad: 0.59, piano: 0.89, pulse: 0.86, roll: 0.41 }
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

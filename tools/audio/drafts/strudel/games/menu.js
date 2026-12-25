// Menu, "Front door": friendly and unhurried, F major, 104 beats a minute, 3:42. The electric piano says hello, the grand piano answers.
const CPS = 104 / 240, BARS = 96
const { eachBar, per, pulse, chords, bass, sing } = piece({
  form: 'A A B A C C B A A B C A',
  progs: { A: 'F Am Bb Bb Dm Am Gm C', B: 'Bb C Am Dm Gm Am Bb C', C: 'Bb Bb F F Gm Gm Cs C' },
  tunes: {
    a: 'a3:2 c4:2 f4:4 | e4:6 -:2 | d4:2 f4:2 a4:4 | g4:2 f4:6 | a3:2 d4:2 f4:4 | e4:2 c4:2 g3:4 | bb3:2 d4:2 f4:2 a4:2 | g4:8',
    b: 'c5:3 a4:1 f4:4 | g4:3 e4:1 c4:4 | d4:2 f4:2 bb4:3 a4:1 | g4:2 f4:2 d4:4 | f4:3 e4:1 d4:4 | c4:2 e4:2 g4:4 | bb4:2 a4:2 g4:2 d4:2 | e4:6 -:2',
    c: 'd4:4 f4:4 | e4:6 g4:2 | a4:4 e4:4 | f4:6 -:2 | d4:4 bb3:4 | c4:6 e4:2 | f4:2 g4:2 a4:4 | g4:8',
    d: 'f4:6 d4:2 | a4:8 | g4:4 c5:4 | a4:8 | bb4:6 a4:2 | g4:4 d4:4 | f4:8 | e4:8',
    x: '-:4 c5:2 a4:2 | -:8 | -:4 f4:2 c5:2 | -:8 | -:4 a4:2 c5:2 | -:8 | -:8 | -:4 c5:2 d5:2',
  },
})
const beat = [0, 0, .5, .75, .3, .6, .8, .9, .35, .8, .9, .3]
const stems = {
  lead: echo(epiano(sing('- a - b - - c+ - a. - d+ -').velocity(per([1, .85, 1, .9, 1, 1, .9, 1, .7, 1, .95, 1]))), 60 / 104 * .75, .25),
  piano: echo(grand(sing('- - c - d. d - b+ - c+ - a.').velocity(per([1, 1, .8, 1, .75, .85, 1, 1, 1, .9, 1, .75])), 2800), 60 / 104 * 1.5, .22),
  pulse: echo(saws(pulse(['1 0 3 2 0 4 3 0 1 3 0 2 4 0 3 2', '1 2 3 0 4 3 2 0 1 3 4 0 3 2 1 0', '1 0 2 3 0 4 0 3 2 0 4 3 0 2 3 0'], [.8, .85, .8, .9, .5, .7, .85, .9, .6, .85, .95, .75]), per([520, 620, 760, 900, 600, 900, 1100, 1250, 700, 1100, 1300, 600])).pan(sine.range(.32, .68).slow(3.1)), 60 / 104 * .75, .38).room(.3).roomsize(3),
  pad: pad(chords([.9, .8, .85, .85, 1.1, 1, .9, .9, 1.1, .9, 1, 1]), per([700, 800, 1000, 1100, 900, 1400, 1300, 1500, 900, 1400, 1700, 800])),
  low: low(bass(['r@8', 'r@7 ~', 'r@3 r@3 r@2', 'r@3 r@3 o@2', 'r@8', 'r@3 r@5'], [0, .7, .85, .9, .75, .8, .9, .95, .6, .9, 1, .7])),
  sparkle: echo(glass(sing('x - - x - x - x x - x x'), .7).pan(.7), 60 / 104 * .75, .45).room(.5).roomsize(5),
  kit: stack(kick("[sbd ~ ~ sbd ~ sbd ~ ~]").velocity("[.6 ~ ~ .3 ~ .5 ~ ~]"), hats("[~ white]*4").velocity("[.4 .55]*2").pan(.6), hats("white*16", .018).velocity("[.2 .1 .16 .12]*4").pan(.42), snap("[~ pink ~ pink]").velocity(.5)).mul(velocity(per(beat))),
}
const levels = { lead: -21.5, piano: -21.5, pulse: -26, pad: -25, low: -24, sparkle: -33, kit: -28.5 }
// how loud each part is, which follows from the levels above (LUFS)
const mix = { kit: 0.73, lead: 1.51, low: 0.61, pad: 0.56, piano: 0.81, pulse: 0.89, sparkle: 0.24 }
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

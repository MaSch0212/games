// Crates, "Night shift": a warehouse that works by itself. D minor (played a semitone up, as the game's track now), 96 beats a
// minute, 3:40. Wood and heavy steps: the tune goes three, three, two, like pushing something along; marimba, then the low piano.
const CPS = 96 / 240, BARS = 88
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: 1,
  form: 'A A B A C A B C B A A',
  progs: { A: 'Dm Dm Bb Bb Gm Gm Am Am', B: 'F F C C Dm Dm Bb C', C: 'Gm Gm Dm Dm Bb Bb A7 A7' },
  tunes: {
    a: 'd4:3 a3:3 -:2 | f4:3 e4:3 d4:2 | d4:3 a3:3 -:2 | f4:2 g4:2 a4:4 | bb4:3 a4:3 g4:2 | d4:6 -:2 | c4:3 e4:3 g4:2 | e4:6 -:2',
    b: 'a4:3 g4:3 f4:2 | c4:6 -:2 | g4:3 d4:3 e4:2 | c4:6 -:2 | f4:3 e4:3 d4:2 | a3:4 d4:4 | d4:3 f4:3 bb4:2 | a4:3 g4:5',
    c: 'd4:8 | bb3:2 d4:2 g4:4 | f4:8 | e4:2 d4:2 a3:4 | d4:4 f4:4 | a4:6 g4:2 | e4:8 | -:2 a3:2 c#4:2 e4:2',
    d: 'd4:1 e4:1 f4:1 a4:3 -:2 | f4:1 e4:1 d4:1 a3:5 | d4:1 f4:1 a4:1 bb4:3 a4:2 | f4:2 d4:6 | g4:1 a4:1 bb4:1 d5:3 c5:1 bb4:1 | a4:2 g4:2 d4:4 | c4:1 d4:1 e4:1 g4:3 a4:2 | e4:6 -:2',
  },
})
const beat = [0, .6, .8, .9, .35, .9, 1, .4, .9, 1, .5]
const stems = {
  lead: echo(woods(sing('- a - d - - b+ - - d+ a.').velocity(per([1, .9, 1, .9, 1, 1, .95, 1, 1, 1, .8]))), 60 / 96 * .75, .28),
  piano: echo(grand(sing('- - b - c a+ - c. b+ - -').velocity(per([1, 1, .85, 1, .8, .9, 1, .75, .95, 1, 1])), 2300), 60 / 96 * 1.5, .22),
  machine: echo(woods(pulse(['1 0 0 3 0 0 2 0 1 0 0 4 0 0 3 0', '1 0 2 3 0 2 4 0 1 0 2 3 0 4 2 0', '1 0 0 2 0 0 3 0 4 0 0 3 0 2 0 0'], [.9, .7, .7, .75, .55, .8, .8, .5, .75, .85, .85])).pan(sine.range(.3, .7).slow(4.3)), 60 / 96 * .5, .3),
  pulse: saws(pulse(['1 1 3 1 1 2 1 1 3 1 1 4 1 3 1 2', '1 1 2 1 1 3 1 1 4 1 1 3 1 2 1 3'], [.5, .6, .75, .8, .6, .85, .9, .7, .9, 1, .6]), per([360, 420, 560, 700, 480, 800, 950, 560, 900, 1150, 460])).pan(.42).room(.25).roomsize(3),
  pad: pad(chords([1, .8, .85, .8, 1.1, .8, .9, 1.1, .9, .9, 1]), per([450, 550, 700, 750, 800, 900, 1000, 800, 1000, 1200, 600]), .9),
  low: low(bass(['r@16', 'r@6 r@6 r@4', 'r@6 r@6 o@4', 'r@3 ~@3 r@6 r@4'], [.7, .85, .9, .95, .7, 1, 1, .7, .95, 1, .8])),
  steps: stack(s("[cajon ~ ~ cajon ~ ~ cajon ~]").n("<[4 ~ ~ 14 ~ ~ 16 ~] [5 ~ ~ 15 ~ ~ 17 ~]>").velocity("[.9 ~ ~ .5 ~ ~ .6 ~]").room(.3).roomsize(3), s("[~ woodblock ~ ~ woodblock ~ ~ woodblock]").n("[~ 7 ~ ~ 8 ~ ~ 9]").velocity(.35).pan(.68).room(.4).roomsize(4)).postgain(1.6).mul(velocity(per(beat))),
  kit: stack(kick("[sbd ~ ~ ~ ~ ~ sbd ~]").velocity("[.65 ~ ~ ~ ~ ~ .4 ~]"), hats("white*8", .035).velocity("[.34 .16 .24 .3 .16 .24 .34 .18]").pan(.58), snap("[~ ~ pink ~]").velocity(.55)).mul(velocity(per(beat))),
}
const levels = { lead: -21.5, piano: -21.5, machine: -29, pulse: -28, pad: -25.5, low: -23, steps: -30, kit: -29 }
// how loud each part is, which follows from the levels above (LUFS)
const mix = { kit: 0.51, lead: 3.35, low: 0.62, machine: 1.91, pad: 0.54, piano: 0.87, pulse: 0.71, steps: 1.11 }
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

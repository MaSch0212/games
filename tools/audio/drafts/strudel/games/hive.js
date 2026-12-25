// Hive, "Six sides, humming": G dorian, bars of six quick notes (a hexagon has six sides), 3:52. A warm hum that swells like a
// swarm, a harp that goes round in sixes, the grand piano with a dancing tune.
const CPS = 1 / 1.71, BARS = 136, E8 = 1.71 / 6
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: -2, unit: 6,
  form: 'A A B A C A B C B A D A C B A A A',
  progs: { A: 'Gd Gd C C Gd Gd F F', B: 'Bb Bb F F Gm Gm C C', C: 'Dm Dm Am Am Bb Bb Gm Gm', D: 'Bb Bb Bb Bb Dm Dm C C' },
  tunes: {
    a: 'g3:1 bb3:1 d4:1 g4:3 | f4:2 d4:1 bb3:3 | c4:1 e4:1 g4:1 a4:3 | g4:6 | g3:1 bb3:1 d4:1 g4:3 | bb4:2 a4:1 g4:3 | f4:2 c4:1 a3:3 | c4:6',
    b: 'd4:3 f4:3 | bb4:4 a4:2 | a4:2 g4:1 f4:3 | c4:6 | bb3:3 d4:3 | g4:4 a4:2 | g4:2 f4:1 e4:3 | c4:6',
    c: 'a4:2 f4:1 d4:3 | f4:2 e4:1 d4:3 | g4:2 e4:1 c4:3 | e4:6 | d4:2 f4:1 bb4:3 | a4:2 f4:1 d4:3 | bb3:2 d4:1 g4:3 | g4:6',
    d: 'g4:.5 a4:.5 bb4:.5 a4:.5 g4:1 d4:3 | f4:1 g4:1 f4:1 d4:3 | e4:.5 f4:.5 g4:.5 f4:.5 e4:1 c4:3 | e4:1 g4:1 a4:1 g4:3 | g4:.5 a4:.5 bb4:.5 a4:.5 g4:1 d4:3 | bb4:1 a4:1 g4:1 d4:3 | f4:.5 g4:.5 a4:.5 g4:.5 f4:1 c4:3 | a3:1 c4:1 f4:1 a4:3',
    e: 'd4:6 | f4:6 | c4:6 | a4:4 f4:2 | f4:6 | a4:6 | g4:6 | e4:6',
  },
})
const beat = [0, .5, .6, .8, .4, .9, .9, .4, .8, 1, 0, .8, .5, .9, 1, .8, .3]
const stems = {
  lead: echo(grand(sing('- a b - - d+ - c+ - d e - c. b+ - a+ -').velocity("[1 .7 .78 .92 .7 .78]".mul(per([1, .85, .85, 1, 1, .95, 1, .85, 1, 1, .7, 1, .75, .95, 1, .95, 1]))), 3000), E8 * 3, .2),
  second: echo(epiano(sing('- - - a+ c - b - b+ - - d - - d+ - a.').velocity(.85)), E8 * 2, .26),
  comb: echo(harp(pulse(['1 2 3 4 3 2', '1 3 2 4 2 3', '1 3 4 2 4 3', '1 2 4 3 4 2'], [.85, .8, .8, .85, .7, .85, .85, .75, .85, .9, .6, .85, .7, .9, .95, .9, .8])).pan(sine.range(.3, .7).slow(5)), E8 * 3, .25),
  pulse: saws(pulse(['1 1 3 1 2 1 1 3 1 1 4 1', '1 3 1 1 2 1 1 4 1 3 1 1'], [0, .5, .6, .75, .6, .85, .85, .6, .8, .95, 0, .8, .6, .9, 1, .8, 0]), per([400, 450, 550, 700, 600, 850, 950, 650, 900, 1150, 500, 900, 700, 1100, 1300, 900, 400])).pan(.6).room(.25).roomsize(3),
  // the hum: two low voices that beat against each other
  hum: hall(eachBar((c) => '[' + (c[0] + 12) + ',' + c[1] + ']').s("sawtooth").attack(.5).release(.8).lpf(sine.range(260, 620).slow(7)).tremolo(per([5, 5, 6, 6, 5, 7, 7, 5, 6, 7, 4, 6, 5, 7, 7, 6, 5])).tremolodepth(.35).jux((x) => x.detune(.09)).velocity(.7).postgain(.5), .4, 4),
  pad: pad(chords([.9, .8, .9, .85, 1.05, .85, .9, 1.05, .9, .9, 1.1, .9, 1.1, .9, .95, .9, 1]), per([600, 700, 900, 900, 1100, 1100, 1300, 1000, 1300, 1500, 900, 1200, 1100, 1500, 1700, 1300, 600])),
  low: low(bass(['r@6', 'r@4 r@2', 'r@3 r@2 o', 'r@3 o@3'], [0, .8, .85, .9, .75, .95, .95, .7, .9, 1, .5, .9, .75, .95, 1, .9, .6])),
  kit: stack(kick("<[sbd ~ ~ ~ ~ ~] [sbd ~ ~ ~ sbd ~]>").velocity("[.6 ~ ~ ~ .35 ~]"), s("shaker_small*6").n("[4 6 5 6 4 7]").velocity("[.8 .35 .45 .65 .35 .5]").pan("[.65 .4]*3").hpf(2500).postgain(3), snap("[~ ~ ~ pink ~ ~]").velocity(.45), s("[~ ~ cajon ~ ~ cajon]").n("[~ ~ 16 ~ ~ 17]").velocity("<0 .4 0 .5>")).mul(velocity(per(beat))),
}
const levels = { lead: -21.5, second: -22.5, comb: -26, pulse: -29, hum: -29, pad: -26, low: -24.5, kit: -29 }
// how loud each part is, which follows from the levels above (LUFS)
const mix = { comb: 0.45, hum: 0.60, kit: 0.56, lead: 0.78, low: 0.57, pad: 0.48, pulse: 0.61, second: 1.15 }
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

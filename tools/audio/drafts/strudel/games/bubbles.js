// Bubbles, "Up they go": light and bouncing, four beats of three, B flat with a raised fourth (played a tone up, as the game's track
// now). vibraphone, chimes and small sounds that rise and burst. One file for three tracks: put const MODE = 0 before it: 0 the game (108 beats a minute, 3:51),
// 1 Zen (the same tune at 72, no drums, few notes, 4:00), 2 Rush (at 140, a driving beat, 3:39).
const T = [108, 72, 140][MODE], Q = 60 / T, CPS = T / 240, BARS = [104, 72, 128][MODE], zen = MODE === 1, rush = MODE === 2
const pick = (...x) => x[MODE]
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: 2, unit: 12,
  form: pick('A A B A C A B C A B A C A', 'A A B C A B C A A', 'A A B A C A B A C A B A C B A A'),
  progs: { A: 'Bl Bl F F Gm Gm C C', B: 'Dm Dm Bb Bb F F C C', C: 'Gm Am Bb C Gm Am Bb Bb' },
  tunes: {
    a: 'd4:2 f4:1 a4:3 -:3 e4:2 g4:1 | a4:3 e4:3 d4:6 | c4:2 f4:1 a4:3 -:3 g4:2 f4:1 | g4:3 f4:3 c4:6 | bb3:2 d4:1 g4:3 -:3 f4:2 d4:1 | f4:3 d4:3 bb3:6 | c4:2 e4:1 g4:3 -:3 a4:2 g4:1 | e4:3 d4:3 c4:6',
    b: 'f4:3 a4:3 d4:6 | e4:2 f4:1 e4:3 a3:6 | d4:3 f4:3 bb4:6 | a4:2 bb4:1 a4:3 f4:6 | c4:3 f4:3 a4:6 | g4:2 a4:1 g4:3 f4:6 | e4:3 g4:3 c5:6 | a4:3 g4:9',
    c: 'd4:3 bb3:3 g4:6 | e4:3 c4:3 a4:6 | f4:3 d4:3 bb4:6 | g4:9 e4:3 | d4:3 g4:3 bb4:3 a4:3 | g4:3 e4:3 c4:6 | d4:3 f4:3 a4:6 | f4:9 -:3',
    d: 'd4:1 f4:1 a4:1 bb4:3 a4:1 f4:1 d4:1 e4:3 | a4:3 e4:3 d4:6 | c4:1 f4:1 g4:1 a4:3 g4:1 f4:1 c4:1 f4:3 | g4:2 a4:1 g4:3 c4:6 | bb3:1 d4:1 f4:1 g4:3 bb4:1 a4:1 g4:1 d4:3 | f4:3 d4:3 g4:6 | c4:1 e4:1 g4:1 c5:3 a4:1 g4:1 e4:1 g4:3 | e4:3 d4:3 c4:6',
  },
})
const beat = pick([0, .5, .7, .8, .3, .9, .9, .4, .9, 1, 1, .5, .3], [0], [.4, .8, .9, .95, .5, 1, 1, 1, .5, .95, 1, 1, .5, .9, 1, .6])
const L = (a, b, c) => per(pick(a, b, c))
const stems = {
  lead: echo(vibes(sing(pick('- a - d - a+ b+ - d - a+ - a.', '- a. - c. a - c - a.', '- a b d - a+ b+ d - a+ b d+ - b+ d+ a')).velocity("[1 .7 .8 .92 .7 .8 .95 .7 .8 .9 .7 .8]".mul(pick(.9, .75, 1)))), Q * 2 / 3, .28),
  piano: echo(grand(sing(pick('- - b - c - - c - b+ - c+ -', '- - b. - - b - a. -', '- - - - c+ - - - c+ - - - c - - -')).velocity(pick(.85, .7, .95)), pick(2900, 2100, 3800)), Q * 4 / 3, .24),
  answer: echo(chimes(eachBar((c, s, b) => (b % 4 === 3 || (rush && b % 4 === 1)) && (zen || s % 3 !== 0) ? '~@6 ' + (c[4] + 12 > 78 ? c[4] : c[4] + 12) + '@2 ' + (c[3] + 12 > 78 ? c[3] : c[3] + 12) + '@4' : null)).velocity(.7).pan(.66), Q * 2 / 3, .35),
  // the bubbles: a short sine that slips upwards
  blips: echo(eachBar((c, s, b) => (zen && b % 2 ? null : ['~@4 X ~ ~ Y ~@4', '~ X ~@6 Y ~ X ~', '~@2 Y ~@5 X ~ ~ Y', '~@7 X Y ~@3'][(b + s) % 4].replaceAll('X', c[2] + 12).replaceAll('Y', c[4] + (c[4] > 66 ? 0 : 12)))).s("sine").penv(7).pattack(.05).attack(.004).decay(.09).sustain(0).velocity(rand.range(.4, 1)).pan(rand.range(.2, .8)), Q / 3, .4).room(.5).roomsize(4),
  pulse: echo(round(pulse(zen ? ['1 0 0 3 0 0 2 0 0 4 0 0', '1 0 0 2 0 0 4 0 0 3 0 0'] : ['1 0 3 2 0 4 1 0 3 4 0 2', '1 2 3 0 4 3 1 2 4 0 3 2', '1 0 2 3 0 4 3 0 2 4 0 3'], pick([.8, .85, .8, .9, .55, .9, .9, .6, .95, .9, 1, .7, .8], [.8, .7, .75, .6, .8, .75, .6, .7, .8], [.9, .85, .9, .9, .6, 1, .95, 1, .6, .95, 1, 1, .6, .95, 1, .9]))).pan(sine.range(.3, .7).slow(2.3)), Q * 2 / 3, .35).room(.35).roomsize(3),
  ...(rush ? { drive: saws(pulse(['1 1 3 1 1 2 1 1 4 1 1 3', '1 3 1 2 1 3 1 4 1 3 1 2'], [.5, .7, .8, .85, .7, .95, .95, 1, .7, .9, 1, 1, .7, .95, 1, .7]), per([500, 700, 900, 1000, 700, 1300, 1400, 1600, 800, 1300, 1600, 1800, 900, 1700, 2000, 900])).pan(.4).room(.2).roomsize(3) } : {}),
  pad: pad(chords(pick([1, .85, .9, .85, 1.1, .9, .9, 1.1, .9, .9, .95, 1.1, 1], [1, .95, 1, 1.05, .95, 1, 1.05, .95, 1], [.9, .8, .85, .85, 1.1, .85, .9, .85, 1.1, .9, .9, .9, 1.1, .9, .9, 1])),
    L([700, 800, 1100, 1100, 1300, 1300, 1500, 1200, 1500, 1700, 1800, 1300, 700], [600, 700, 900, 1000, 800, 1000, 1100, 800, 600], [800, 1000, 1200, 1300, 1500, 1500, 1700, 1700, 1500, 1600, 1900, 2000, 1500, 1900, 2100, 1000]), zen ? 1.4 : .6),
  low: low(bass(zen ? ['r@12'] : rush ? ['r@3 r@3 r@3 r@3', 'r@2 r r@2 o r@2 r r@2 o'] : ['r@6 r@5 ~', 'r@3 ~@2 r r@3 o@3', 'r@5 r r@6'], pick([0, .8, .85, .9, .7, .95, .95, .7, .95, 1, 1, .75, .7], [0, .6, .65, .7, .6, .7, .7, .6, .5], [.7, .9, .9, .95, .75, 1, 1, 1, .75, 1, 1, 1, .75, 1, 1, .8]))),
  ...(zen ? {} : { kit: stack(kick(rush ? "sbd*4" : "[sbd ~ ~ ~ ~ sbd sbd ~ ~ ~ ~ ~]").velocity(rush ? .62 : .5), hats("[white ~ white]*4", .03).velocity("[.4 ~ .22 .55 ~ .25]*2").pan(.6), hats("white*12", .016).velocity("[.16 .1 .12]*4").pan(.4), snap("[~ pink ~ pink]").velocity(rush ? .65 : .45)).mul(velocity(per(beat))) }),
}
const levels = { lead: -21.5, piano: -21.5, answer: -31, blips: pick(-30, -33, -31), pulse: -26, drive: -27.5, pad: pick(-25.5, -24.5, -26), low: pick(-24, -26, -23), kit: pick(-28, -99, -25) }
// how loud each part is, which follows from the levels above (LUFS)
const mix = [
  { answer: 0.65, blips: 1.12, kit: 0.66, lead: 1.22, low: 0.55, pad: 0.53, piano: 0.74, pulse: 0.80 },
  { answer: 0.60, blips: 0.93, lead: 2.26, low: 0.60, pad: 0.65, piano: 1.36, pulse: 1.64 },
  { answer: 0.49, blips: 0.92, drive: 0.64, kit: 0.60, lead: 1.04, low: 0.54, pad: 0.47, piano: 0.56, pulse: 0.66 },
][MODE]
stack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)

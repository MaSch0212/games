// DRAFT: "Six sides", the long version for two pianos, in Strudel (paste it at strudel.cc). 64 bars of 6/8, 2:03, then it loops:
//   theme | theme, varied | middle part | quick part | theme with runs | calm part | quick part, varied | theme, full
setcpm(60 / 1.92)
samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json') // recorded instruments, CC0

// a chord: the bass and its second note, what the strings hold, what the harp breaks
const C = {
  F: ['f2 c3', 'a3 c4 g4', 'c3 a3 c4 g4 c4'], Am: ['a2 e2', 'g3 c4 e4', 'e3 g3 c4 e4 c4'], Bb: ['bb2 f2', 'a3 d4 f4', 'f3 a3 d4 f4 d4'],
  Cs: ['c3 g2', 'bb3 d4 f4', 'g3 bb3 d4 f4 d4'], C7: ['c3 g2', 'bb3 e4 g4', 'g3 bb3 e4 g4 e4'], Cj: ['c3 g2', 'g3 c4 e4', 'g3 c4 e4 g4 e4'],
  Dm: ['d3 a2', 'a3 c4 f4', 'a3 c4 e4 f4 c4'], Gm: ['g2 d3', 'bb3 d4 f4', 'd3 bb3 d4 f4 d4'], GB: ['b2 g2', 'g3 d4 f4', 'g3 b3 d4 f4 d4'],
  Bbm: ['bb2 f2', 'g3 db4 f4', 'f3 g3 db4 f4 db4'], A7: ['a2 e2', 'g3 c#4 e4', 'e3 g3 c#4 e4 c#4'],
}
const plan = [
  'F Am Bb Cs Dm Gm C7 F', 'F Am Bb Cs Dm Gm C7 F', 'Bb Am Gm Cs Dm GB Bbm C7', 'Dm Bb F Cj Dm Bb Gm C7',
  'F Am Bb Cs Dm Gm C7 F', 'Bb Cj Am Dm Gm Am Bb Cs', 'Dm Bb F Cj Gm A7 Dm C7', 'F Am Bb Cs Dm Gm F Cs',
].join(' ').split(' ').map((name) => C[name])
const eachBar = (f) => note(slowcat(...plan.map((c, bar) => mini(f(c, Math.floor(bar / 8), bar)))))
const quick = (part) => part === 3 || part === 6

const tune = note(`<
  [a3@2 c4 f4@3] [e4@3 c4@2 d4] [d4@3 f4@2 d4] [c4@5 ~]
  [a3@2 d4 a4@3] [g4@2 f4 d4@2 bb3] [c4@2 d4 g4@2 e4] [f4@5 ~]

  [a3@2 [c4 e4] f4@2 [g4 f4]] [e4@2 [d4 e4] c4@2 d4] [d4@2 [e4 f4] a4@2 [g4 f4]] [g4@3 ~ [d4 f4] g4]
  [a4@2 [g4 a4] f4@2 [e4 d4]] [g4@2 [f4 g4] d4@2 bb3] [c4 [d4 e4] g4 bb4@2 [a4 g4]] [f4@4 ~@2]

  [d4@2 c4 a3@3] [c4@2 a3 e3@3] [bb3@2 a3 g3@2 f3] [g3@3 c4@2 ~]
  [f3@2 a3 d4@3] [b3@2 d4 g3@3] [db4@3 bb3@2 g3] [c4@2 [d4 e4] [f4 g4] [a4 bb4] [g4 e4]]

  [[d4 a3] [d4 e4] [f4 e4] f4 a4 [g4 f4]] [[d4 bb3] [d4 f4] [g4 f4] d4@2 [c4 d4]] [[c4 a3] [c4 f4] [g4 f4] a4 c5 [a4 g4]] [[g4 e4] [c4 e4] [f4 e4] g4@2 e4]
  [[f4 d4] [a3 d4] [e4 f4] a4 d5 [c5 a4]] [[bb4 a4] [f4 d4] [f4 g4] a4@2 f4] [[g4 d4] [bb3 d4] [g4 a4] bb4 [a4 g4] [f4 d4]] [e4@2 [g4 e4] c4@2 ~]

  [a3@2 c4 f4@2 [e4 f4]] [e4@3 [g4 e4] [c4 a3] d4] [d4@2 f4 a4@2 [g4 f4]] [g4@2 [f4 g4] [bb4 a4] [g4 f4] [d4 c4]]
  [a3@2 d4 a4@2 [bb4 a4]] [g4@2 f4 [d4 f4] [g4 bb4] a4] [g4 [e4 g4] [c5 bb4] [a4 g4] [f4 e4] [d4 e4]] [f4@5 ~]

  [f4@3 d4@3] [e4@3 g4@3] [e4@4 c4@2] [a3@5 ~]
  [bb3@3 d4@3] [c4@3 e4@3] [d4@2 f4 a4@3] [g4@3 [c4 d4] [f4 g4] [a4 bb4]]

  [d4 [f4 a4] d5 [c5 a4] f4 [e4 f4]] [d4 [f4 bb4] [a4 g4] f4@2 [d4 f4]] [c4 [f4 a4] c5 [bb4 a4] f4 [g4 a4]] [[g4 c4] [e4 g4] [a4 g4] e4@2 [d4 e4]]
  [[g4 bb4] [a4 g4] [d4 g4] bb4@2 [a4 g4]] [[a4 g4] [e4 c#4] [e4 g4] a4@2 [g4 e4]] [[f4 e4] [d4 a3] [d4 f4] a4@2 f4] [[g4 f4] [e4 d4] [c4 e4] g4@2 ~]

  [a3@2 c4 [f4,a3]@2 [g4 f4]] [[e4,g3]@3 c4@2 d4] [[d4,f3]@2 [e4 f4] [a4,d4]@2 [g4 f4]] [[g4,bb3]@3 ~ [d4 f4] g4]
  [[a4,c4]@2 g4 f4@2 [e4 d4]] [[g4,bb3]@2 f4 d4@2 e4] [[f4,a3]@5 ~] [~@3 g3@2 g3]
>`)

// a low second voice: rests where the tune first speaks, then holds against it
const answer = note(`<
  ~ ~ ~ [~@3 e3 f3 g3] [a3@6] [g3@6] [e3@6] [c3@3 e3 f3 g3]
  [a3@6] [g3@6] [f3@6] [f3@3 g3 a3 bb3] [a3@6] [g3@3 f3@3] [e3@6] [f3@2 c4 a3@3]
  ~ ~ ~ [~@3 e3 f3 g3] [a3@6] [g3@3 b3@3] [bb3@6] [g3@3 e3@3]
  [d3@6] [f3@6] [f3@3 a3@3] [g3@6] [a3@6] [d3@3 f3@3] [g3@6] [g3@3 bb3@3]
  [f3@3 a3@3] [g3@6] [f3@3 a3@3] [g3@3 bb3 a3 g3] [f3@3 a3@3] [bb3@3 d3@3] [e3@6] [f3@2 c4 a3@3]
  [f3@6] [g3@6] [a3@6] [f3@3 e3 d3 c3] [d3@6] [e3@6] [f3@6] [g3@6]
  [a3@6] [d3@3 f3@3] [a3@3 f3@3] [g3@6] [g3@3 bb3@3] [g3@3 e3@3] [f3@6] [e3@3 g3@3]
  [f3@3 a3@3] [g3@6] [f3@3 a3@3] [g3@3 bb3 a3 g3] [f3@3 a3@3] [bb3@3 d3@3] [c3@2 f3 a3@3] [g3@6]
>`)

const swell = "<.8!8 .95!8 .85!8 1!8 .95!8 .72!8 1!8 1.05!8>"
const accent = "[.94 .6 .66 .58 .68 .62 .86 .6 .66 .58 .7 .62]"
const loose = (x) => x.nudge(rand.range(0, 0.01))

// ---- the band
const grand = loose(tune).s("steinway").postgain(.6).pan(.55).velocity(accent.mul("<.92!8 1!8 .92!8 .95!8 1!8 .82!8 1!8 1.05!8>").mul(rand.range(.94, 1))).clip(1.15).release(.35).lpf("<3200!24 3800!8 3400!8 2600!8 4000!8 3600!8>").room(.4).roomsize(3)
// the second piano, softer and to the left, moves under the tune: another pattern in every part, busier in the quick ones
const under = [
  ([a, b, c]) => '[' + a + '@3 ' + c + '@3]', // theme: two notes a bar (from bar 5)
  ([a, b, c, d]) => '[' + a + ' ' + b + ' ' + c + ' ' + d + ' ' + c + ' ' + b + ']', // flowing
  ([a, b, c]) => '[' + a + '@2 ' + c + ' ' + b + '@2 ' + c + ']', // rocking
  ([a, b, c]) => '[' + a + ' [' + b + ',' + c + '] [' + b + ',' + c + '] ' + a + ' [' + b + ',' + c + '] [' + b + ',' + c + ']]', // a small dance
  ([a, b, c, d]) => '[' + a + ' ' + b + ' [' + c + ' ' + d + '] ' + c + ' ' + b + ' [' + a + ' ' + b + ']]',
  ([a, b, c]) => '[[' + a + ',' + b + ',' + c + ']@6]', // calm: one chord a bar
  ([a, b, c]) => '[[' + a + ' ' + c + '] [' + b + ' ' + c + '] [' + a + ' ' + c + '] [' + b + ' ' + c + '] [' + a + ' ' + c + '] [' + b + ' ' + c + ']]', // rolling
  ([a, b, c, d]) => '[[' + a + ' ' + b + '] [' + c + ' ' + d + '] [' + c + ' ' + b + '] [' + a + ' ' + b + '] [' + c + ' ' + d + '] [' + c + ' ' + b + ']]', // waves
]
const backing = loose(eachBar((c, part) => under[part](c[2].split(' ')))).s("kawai")
  .velocity("[.9 .62 .72 .6 .76 .62 .84 .6 .72 .6 .74 .6]".mul("<0!4 .7!4 .85!8 .8!8 .8!8 .9!8 .95!8 .7!8 .82!8>").mul(rand.range(.88, 1)))
  .clip("<1.5!8 2!8 1.5!8 .85!8 2!8 1.2!8 1!8 1.6!8>").release(.3).lpf(2200).pan(.36).room(.35).roomsize(3)
// the harp breaks the chords as long as the second piano is silent, then only sparkles between its notes
const harp = loose(eachBar((c, part, bar) => { const [a, b, x, y, z] = c[2].split(' '); return bar < 4 || part === 2 ? '[~ ' + c[2] + ']' : quick(part) ? '[[' + c[1].replaceAll(' ', ',') + ']@6]' : part === 5 ? '[~ ' + b + ' ' + x + ' ' + y + ' ~@2]' : '[~@2 ' + y + ' ~@2 ' + z + ']' }))
  .s("folkharp").velocity(rand.range(.78, 1).mul(swell).mul("<1!24 .5!8 1!16 .5!8 1!8>")).pan("[.6 .55 .6 .65 .7 .6]").clip(3).release(.4).lpf(5000).room(.35).roomsize(3)
const strings = eachBar((c) => '[' + c[1].replaceAll(' ', ',') + ']').s("gm_string_ensemble_1").n(2).velocity("<.7!8 .95!8 .9!8 .8!8 .95!8 1.1!8 .9!8 1.1!8>").attack(.5).release(1.2)
  .lpf("<1500!8 2300!8 1700!8 2600!8 2300!8 2000!8 3200!8 3400!8>").hpf(170).jux(x => x.detune(.06)).room(.6).roomsize(4)
const second = answer.s("gm_cello").velocity("<.9!24 .8!8 .9!8 1.1!8 .85!8 1!8>").attack(.12).release(.3).lpf(1800).pan(.35).room(.4).roomsize(3)
// one long note, then two; in the quick parts it walks along
const upright = eachBar((c, part) => { const [a, b] = c[0].split(' '); return part === 0 || part === 5 ? '[' + a + '@6]' : quick(part) ? '[' + a + '@2 ' + a + ' ' + b + '@2 ' + a + ']' : '[' + a + '@3 ' + b + '@3]' })
  .s("gm_acoustic_bass").n(1).velocity(swell).clip(.92).release(.12).lpf(1600)
// answers where the tune takes a breath
const marimba = note(`<
  ~!11 [~@3 g4 c5 ~] ~!3 [~@4 [a4 c5] f4]
  ~!3 [~@4 [g4 c5] f4] ~!11 [~@5 c5]
  ~!7 [~@4 [c5 a4] f4] ~!8
  ~!14 [~@2 c5 a4 f4 ~] ~
>`).s("gm_marimba").n(3).pan(.72).delay(.3).delaytime(.64).delayfeedback(.35).room(.35).roomsize(3)
const vibes = note(`<
  ~!40
  [~@2 a4 ~ f4 ~] [~@2 c5 ~ g4 ~] [~@3 g4 [a4 g4] e4] [~@2 [d4 e4] f4 a4 c5] [~@2 f4 ~ bb4 ~] [~@2 g4 ~ c5 ~] ~ ~
  ~!16
>`).s("vibraphone_soft").clip(3).release(.8).pan(.62).delay(.25).delaytime(.64).delayfeedback(.35).room(.5).roomsize(4)
const drums = "<0!4 .3 .4 .5 .6 .95!8 0 0 .3 .4 .55 .7 .85 1 1!8 .95!8 0!4 .2 .35 .5 .8 1.05!8 1!8>"
const hands = stack(
  s("<shaker_small*6!24 shaker_small*12!8 shaker_small*6!16 shaker_small*12!8 shaker_small*6!8>").n("[4 6 5 6 4 7]").velocity("[1 .4 .5 .36 .6 .4 .85 .4 .5 .36 .65 .42]").pan("[.7 .35]*3").hpf(2500).postgain(3),
  s("[cajon ~ ~ cajon ~ ~]").n("[4 ~ ~ 14 ~ ~]").velocity("[.9 ~ ~ .6 ~ ~]").room(.2).roomsize(2),
  s("<~ [~@5 cajon]>").n(17).velocity(.45),
  s("<~!24 [~ ~ cajon ~ [cajon cajon] ~]!8 ~!16 [~ ~ cajon ~ [cajon cajon] ~]!8 ~!8>").n("[16 17]*3").velocity(.42),
  s("<~!23 [~@3 cajon*6@3] ~!23 [~@3 cajon*6@3] ~!16>").n("[16 17]*6").velocity(saw.range(.2, .75)),
  s("[framedrum ~ ~ ~ ~ ~]").n("<5 6>").velocity(.8).lpf(900),
).mul(velocity(drums))

// ---- the mix: levels as measured, each part with a room and an echo of its own (orbit)
stack(
  backing.mul(postgain(0.57)).orbit(1),
  harp.mul(postgain(0.86)).orbit(2),
  strings.mul(postgain(0.28)).orbit(3),
  second.mul(postgain(0.55)).orbit(4),
  upright.mul(postgain(0.93)).orbit(5),
  marimba.mul(postgain(0.28)).orbit(6),
  vibes.mul(postgain(0.13)).orbit(7),
  hands.mul(postgain(1.37)).orbit(8),
  grand.mul(postgain(0.89)).orbit(9),
)

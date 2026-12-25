// DRAFT: "Quiet machine", in Strudel (paste it at strudel.cc). Calm electronic music that builds by adding and taking away
// layers, with the grand piano of six-sides-long.js on top; its first notes are that piece's theme. 4/4, 128 beats a minute,
// D minor (F major's scale, so the interface's notes fit), 64 bars = 2:00, then it loops:
//   pulse | bass, first notes | beat | melody | only pad and piano | the figure moves | full | winding down
setcpm(128 / 4)
samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json') // recorded instruments, CC0

// a chord lasts two bars: its bass, and four notes for the pulse and the pad
const C = { Dm: 'd2 f3 a3 c4 e4', Bb: 'bb1 f3 a3 c4 d4', F: 'f2 f3 a3 c4 g4', Cj: 'c2 e3 g3 c4 d4', Gm: 'g1 f3 a3 bb3 d4', Am: 'a1 e3 g3 b3 c4' }
const A = 'Dm Bb F Cj', B = 'Gm Am Bb Cj'
const plan = [A, A, A, B, B, A, B, A].join(' ').split(' ').flatMap((name) => [name, name]).map((name) => C[name].split(' '))
const eachBar = (f) => note(slowcat(...plan.map((c, bar) => mini(f(c, bar)))))
const loose = (x) => x.nudge(rand.range(0, 0.008))

// the pulse: sixteenths that lean on every third one, behind a filter that opens over the whole piece and closes at its end
const order = [1, 3, 2, 4, 3, 2, 1, 3, 4, 2, 3, 1, 2, 4, 3, 4]
const pulse = eachBar((c) => order.map((k) => c[k]).join(' ')).s("sawtooth").attack(.004).decay(.16).sustain(.08).release(.1)
  .lpf(saw.range(420, 1500).slow(48).add("<0!48 0!8 -500!4 -900!4>")).lpenv(1.6).lpdecay(.11).lpq(3)
  .velocity("[1 .5 .55 .9 .5 .55 .9 .5 .55 .9 .5 .55 .9 .5 .8 .5]".mul("<1.1!8 .95!8 .9!8 .9!8 .55!8 .9!8 .95!8 1!8>")).pan(sine.range(.3, .7).slow(2.7))
  .delay(.42).delaytime(60 / 128 * .75).delayfeedback(.5).room(.3).roomsize(3)
const pad = eachBar((c) => '[' + c.slice(1).join(',') + ']').s("supersaw").unison(5).detune(.16).spread(.8).attack(.7).release(1.6)
  .lpf(sine.range(500, 1500).slow(16).add("<0!24 400!8 700!8 300!8 900!8 0!8>")).hpf(160).velocity("<1!8 .85!8 .85!8 .9!8 1.1!8 .85!8 .95!8 .95!8>").postgain(.3).room(.7).roomsize(6)
// the bass: long notes first, then it walks with the beat
const sub = eachBar((c, bar) => { const b = c[0], part = Math.floor(bar / 8); return part === 0 ? '~' : part === 1 || part === 4 || part === 7 ? '[' + b + '@7 ~]' : '[' + b + '@3 ' + b + '@3 ' + b + '@2]' })
  .s("triangle").attack(.012).release(.12).lpf(420).velocity("<.8!16 .9!16 .75!8 .95!8 1!8 .8!8>").clip(.92).distort(.25)
const beat = "<0!16 .75!16 0!8 .85!8 1!8 .5!4 .3 .2 0 0>"
const kit = stack(
  s("sbd*4").decay(.2).lpf(500).velocity("[.62 .5 .56 .5]"),
  s("[~ white]*4").attack(.003).decay(.045).sustain(0).hpf(7000).velocity("[.5 .62]*2").pan(.6).postgain(1.6),
  s("white*16").attack(.002).decay(.02).sustain(0).hpf(8000).velocity("[.3 .12 .2 .14]*4").pan("[.35 .45 .65 .55]*4").postgain(1.6),
  s("[~ pink ~ pink]").attack(.002).decay(.09).sustain(0).bpf(1700).bpq(1).velocity(.6).room(.45).roomsize(4),
).mul(velocity(beat))

// the piano: one small figure (two short notes up to a long one) that comes back in every part, over other chords; a long echo
const tune = note(`<
  ~!8
  [a3@2 c4@2 f4@4] [e4@6 ~@2] [d4@2 f4@2 a4@4] [g4@2 f4@6] [a3@2 c4@2 f4@4] [e4@2 c4@2 a3@4] [e4@8] [~@6 d4@2]
  [f4@6 ~@2] ~ [~@4 d4@2 a4@2] [f4@6 ~@2] [~@4 c4@2 g4@2] [f4@4 c4@4] [~@4 e4@2 g4@2] [d4@8]
  [d4@2 f4@2 bb4@4] [a4@6 ~@2] [c4@2 e4@2 a4@4] [g4@6 ~@2] [d4@2 f4@2 a4@4] [g4@2 f4@6] [e4@2 g4@2 c5@4] [a4@2 g4@6]
  [bb3@8] [d4@4 f4@4] [e4@8] [c4@4 e4@4] [f4@8] [d4@4 a4@4] [g4@8] [~@4 e4@2 g4@2]
  [a3@2 c4@2 f4 g4 f4 e4] [e4@6 ~@2] [d4@2 f4@2 a4 bb4 a4 f4] [g4@2 f4@6] [a3@2 c4@2 f4 g4 a4 g4] [f4@2 c4@6] [e4 g4 c5 g4@2 e4 d4 c4] [d4@6 ~@2]
  [d4@2 f4@2 bb4@3 a4] [a4@4 g4@2 f4@2] [c4@2 e4@2 a4@3 g4] [g4@4 e4@4] [d4@2 f4@2 a4 bb4 a4 g4] [g4@2 f4@2 d4@4] [e4@2 g4@2 c5@4] [d5@2 c5@2 g4@4]
  [a3@2 c4@2 f4@4] [e4@6 ~@2] ~ ~ [a3@2 c4@2 g4@4] [f4@6 ~@2] ~ ~
>`)
const grand = loose(tune).s("steinway").velocity("[.95 .72 .85 .74 .92 .72 .84 .74]".mul("<.85!16 .8!8 .95!8 .8!8 1!16 .8!8>").mul(rand.range(.93, 1))).clip(1.3).release(.5)
  .lpf("<2400!16 2600!8 3200!8 2400!8 3800!16 2400!8>").room(.55).roomsize(5).delay(.28).delaytime(60 / 128 * 1.5).delayfeedback(.42)
// small bells between the piano's phrases
const bells = note(`<
  ~!16
  ~ [~@2 a4@2 e4@2 a4@2] ~ [~@2 a4@2 f4@2 c5@2] ~ ~ [~@4 g4@2 d4@2] [~@2 c5@2 g4@4]
  ~!16
  ~ [~@3 e4 a4@2 c5@2] ~ [~@3 f4 a4@2 c5@2] ~ [~@3 g4 a4@2 c5@2] ~ ~
  ~ [~@6 bb4 a4] ~ [~@3 g4 c5@2 b4@2] ~ [~@4 a4 c5@3] ~ [~@6 e4@2]
  ~!8
>`).s("sine").fm(1.4).fmh(3).fmdecay(.14).fmsustain(.1).attack(.004).decay(.7).sustain(0).pan(.68).delay(.45).delaytime(60 / 128 * .75).delayfeedback(.5).room(.5).roomsize(5)

// ---- the mix: levels as measured, each part with a room and an echo of its own (orbit)
stack(
  pulse.mul(postgain(0.89)).orbit(1),
  pad.mul(postgain(0.54)).orbit(2),
  sub.mul(postgain(0.48)).orbit(3),
  kit.mul(postgain(0.50)).orbit(4),
  bells.mul(postgain(0.24)).orbit(5),
  grand.mul(postgain(0.60)).orbit(6),
)

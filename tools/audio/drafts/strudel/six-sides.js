// DRAFT: "Six sides" in Strudel (strudel.cc), to hear what its instruments do for the piece. The same tune, chords and tempo as
// ../six-sides.mjs. One cycle is a bar of 6/8, 32 bars. Paste this file there; the last line says who plays the tune.
setcpm(60 / 1.92)
samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json') // recorded instruments, CC0

const tune = note(`<
  [a3@2 c4 f4@3] [e4@3 c4@2 d4] [d4@3 f4@2 d4] [c4@5 ~@1]
  [a3@2 d4 a4@3] [g4@2 f4 d4@2 bb3] [c4@2 d4 g4@2 e4] [f4@5 ~@1]
  [a3@2 c4 f4@3] [e4@3 c4@2 d4] [d4@3 f4@2 d4] [c4@5 ~@1]
  [a4@2 g4 f4@2 e4] [d4@3 bb3@2 d4] [e4@2 d4 c4@2 g3] [a3@5 ~@1]
  [d4@2 c4 a3@3] [c4@2 a3 e3@3] [bb3@2 a3 g3@2 f3] [g3@3 c4@2 ~@1]
  [f3@2 a3 d4@3] [b3@2 d4 g3@3] [db4@3 bb3@2 g3] [c4@3 bb3@2 g3]
  [a3@2 c4 f4@3] [e4@3 c4@2 d4] [d4@3 f4@2 d4] [c4@5 ~@1]
  [a3@2 d4 a4@3] [g4@2 f4 d4@2 e4] [f4@5 ~@1] [~@3 g3@2 g3]
>`)

const answer = note(`<
  ~ ~ ~ [~@3 e3 f3 g3]
  [a3@6] [g3@6] [e3@6] [c3@3 e3 f3 g3]
  [a3@6] [g3@6] [f3@6] [f3@3 g3 a3 bb3]
  [a3@6] [g3@3 f3@3] [e3@6] [f3@2 c4 a3@3]
  ~ ~ ~ [~@3 e3 f3 g3]
  [a3@6] [g3@3 b3@3] [bb3@6] [g3@3 e3@3]
  [f3@3 a3@3] [g3@6] [f3@3 a3@3] [g3@3 bb3 a3 g3]
  [f3@3 a3@3] [bb3@3 d3@3] [c3@2 f3 a3@3] [g3@6]
>`)

const chords = note(`<
  [a3,c4,g4] [g3,c4,e4] [a3,d4,f4] [bb3,d4,f4]
  [a3,c4,f4] [bb3,d4,f4] [bb3,e4,g4] [a3,c4,g4]
  [a3,c4,g4] [g3,c4,e4] [a3,d4,f4] [bb3,d4,f4]
  [a3,c4,f4] [bb3,d4,f4] [bb3,e4,g4] [a3,c4,g4]
  [a3,d4,f4] [g3,c4,e4] [bb3,d4,f4] [bb3,d4,f4]
  [a3,c4,f4] [g3,d4,f4] [g3,db4,f4] [bb3,e4,g4]
  [a3,c4,g4] [g3,c4,e4] [a3,d4,f4] [bb3,d4,f4]
  [a3,c4,f4] [bb3,d4,f4] [a3,c4,g4] [bb3,d4,f4]
>`)

const broken = note(`<
  [~ c3 a3 c4 g4 c4] [~ e3 g3 c4 e4 c4] [~ f3 a3 d4 f4 d4] [~ g3 bb3 d4 f4 d4]
  [~ a3 c4 e4 f4 c4] [~ d3 bb3 d4 f4 d4] [~ g3 bb3 e4 g4 e4] [~ c3 a3 c4 g4 c4]
  [~ c3 a3 c4 g4 c4] [~ e3 g3 c4 e4 c4] [~ f3 a3 d4 f4 d4] [~ g3 bb3 d4 f4 d4]
  [~ a3 c4 e4 f4 c4] [~ d3 bb3 d4 f4 d4] [~ g3 bb3 e4 g4 e4] [~ c3 a3 c4 g4 c4]
  [~ f3 a3 d4 f4 d4] [~ e3 g3 c4 e4 c4] [~ d3 bb3 d4 f4 d4] [~ g3 bb3 d4 f4 d4]
  [~ a3 c4 e4 f4 c4] [~ g3 b3 d4 f4 d4] [~ f3 g3 db4 f4 db4] [~ g3 bb3 e4 g4 e4]
  [~ c3 a3 c4 g4 c4] [~ e3 g3 c4 e4 c4] [~ f3 a3 d4 f4 d4] [~ g3 bb3 d4 f4 d4]
  [~ a3 c4 e4 f4 c4] [~ d3 bb3 d4 f4 d4] [~ c3 a3 c4 g4 c4] [~ g3 bb3 d4 f4 d4]
>`)

const roots = note(`<
  [f2@3 c3@3] [a2@3 e2@3] [bb2@3 f2@3] [c3@3 g2@3]
  [d3@3 a2@3] [g2@3 d3@3] [c3@3 g2@3] [f2@3 c3@3]
  [f2@3 c3@3] [a2@3 e2@3] [bb2@3 f2@3] [c3@3 g2@3]
  [d3@3 a2@3] [g2@3 d3@3] [c3@3 g2@3] [f2@3 c3@3]
  [bb2@3 f2@3] [a2@3 e2@3] [g2@3 d3@3] [c3@3 g2@3]
  [d3@3 a2@3] [b2@3 g2@3] [bb2@3 f2@3] [c3@3 g2@3]
  [f2@3 c3@3] [a2@3 e2@3] [bb2@3 f2@3] [c3@3 g2@3]
  [d3@3 a2@3] [g2@3 d3@3] [f2@3 c3@3] [c3@3 g2@3]
>`)

// how full it is: A, A' (all in), B (falls back and builds), A'' (fullest)
const swell = "<0.82!8 1!8 0.9!8 1.05!8>"
const drums = "<0!5 .4 .6 .8 1!8 0 0 .3 .5 .7 .85 1 1 1!8>"
const accent = "<.92!4 1!4>".mul("[.85 .62 .62 .8 .62 .62]")
const loose = (x) => x.nudge(rand.range(0, 0.012))

// ---- the band of recorded instruments
const harp = loose(broken).s("folkharp").velocity(rand.range(.75, 1).mul(swell)).pan("[.5 .3 .4 .55 .7 .5]").clip(3).release(.5).lpf(5000).room(.35).roomsize(3)
const strings = chords.s("gm_string_ensemble_1").n(2).velocity(swell).attack(.5).release(1.2).lpf(sine.range(1500, 3800).slow(8)).hpf(170).jux(x => x.detune(.06)).room(.6).roomsize(4)
const second = answer.s("gm_cello").attack(.12).release(.3).lpf(1800).pan(.35).room(.4).roomsize(3)
const upright = roots.struct("<[x@6]!8 [x@3 x@3]!24>").s("gm_acoustic_bass").n(1).velocity(swell).clip(.95).release(.12).lpf(1600)
const marimba = note("<~ ~ ~ [~@2 g4 c5 f5 ~] ~ ~ ~ [~@2 c5 a4 f4 ~]>").s("gm_marimba").n(3).velocity("<.7!8 1!8 0!8 1!8>").pan(.72).delay(.35).delaytime(.64).delayfeedback(.35).room(.35).roomsize(3)
const hands = stack(
  s("shaker_small*6").n("[4 6 5 6 4 7]").velocity("[1 .45 .6 .85 .45 .65]").pan("[.7 .35]*3").hpf(2500).postgain(3),
  s("[cajon ~ ~ cajon ~ ~]").n("[4 ~ ~ 14 ~ ~]").velocity("[.9 ~ ~ .6 ~ ~]").room(.2).roomsize(2),
  s("<~ [~@5 cajon]>").n(17).velocity(.45),
  s("[framedrum ~ ~ ~ ~ ~]").n("<5 6>").velocity(.8).lpf(900),
).mul(velocity(drums))

// ---- the band of Strudel's own synths
const warm = chords.s("supersaw").unison(5).detune(.18).spread(.7).velocity(swell).attack(.6).release(1.4).lpf(sine.range(1400, 4500).slow(8)).lpq(1).hpf(200).phaser(.15).phaserdepth(.3).room(.6).roomsize(4)
const bells = loose(broken).s("sine").fm(1.6).fmh(3).fmdecay(.12).fmsustain(.15).attack(.003).decay(.5).sustain(0).velocity(rand.range(.7, 1).mul(swell)).pan(sine.range(.25, .75).slow(3.3)).delay(.4).delaytime(.48).delayfeedback(.45).room(.35).roomsize(3)
const under = answer.s("triangle").attack(.15).release(.3).lpf(900).pan(.35).room(.4).roomsize(3)
const round = roots.struct("<[x@6]!8 [x@3 x@3]!24>").s("sawtooth").lpf(260).lpenv(2).lpdecay(.18).lpq(2).attack(.005).decay(.7).sustain(.5).release(.12).velocity(swell).clip(.9)
const kit = stack(
  s("white*6").postgain(2).decay("[.06 .03 .035 .055 .03 .045]").sustain(0).attack(.004).hpf(5500).velocity("[.8 .35 .5 .7 .35 .55]").pan("[.65 .38]*3"),
  s("[sbd ~ ~ ~ ~ <~ sbd>]").decay(.22).velocity("[.55 ~ ~ ~ ~ .22]").lpf(700),
  s("[~ ~ ~ pink ~ ~]").decay(.12).sustain(0).attack(.006).bpf(2300).bpq(.7).velocity(.8).room(.3).roomsize(2),
).mul(velocity(drums))

// ---- who plays the tune
const sung = tune.velocity(accent)
const guitar = loose(sung).s("gm_acoustic_guitar_nylon").n(3).clip(1.3).release(.35).room(.4).roomsize(3).delay(.15).delaytime(.64).delayfeedback(.3)
const vibes = loose(sung).s("vibraphone_soft").clip(1.6).release(.6).room(.4).roomsize(3)
const ocarina = sung.s("ocarina").clip(1).attack(.04).release(.12).lpf(4000).room(.5).roomsize(4)
const grand = loose(sung).s("steinway").clip(1.2).release(.4).lpf(3200).room(.4).roomsize(3)
const wood = loose(sung).s("marimba").postgain(12).clip(3).release(.4).room(.4).roomsize(3).delay(.15).delaytime(.64).delayfeedback(.3) // (without the band's own marimba)
const rhodes = loose(sung).s("gm_epiano1").n(1).clip(1.1).release(.4).lpf(6000).tremolo(3).tremolodepth(.2).room(.35).roomsize(3).delay(.25).delaytime(.48).delayfeedback(.35)
const glass = sung.s("supersaw").unison(3).detune(.12).spread(.5).attack(.015).decay(.5).sustain(.6).release(.25).lpf(1300).lpenv(1.8).lpdecay(.35).room(.4).roomsize(3).delay(.3).delaytime(.48).delayfeedback(.4)

// ---- the mix (each part has a room and an echo of its own: orbit; levels measured, so that every part is as loud beside the others whatever its samples are)
const recorded = stack(harp.mul(postgain(0.81)).orbit(1), strings.mul(postgain(0.29)).orbit(2), second.mul(postgain(0.50)).orbit(3), upright.mul(postgain(1.09)).orbit(4), marimba.mul(postgain(0.40)).orbit(5), hands.mul(postgain(1.30)).orbit(6))
const synths = stack(warm.mul(postgain(0.24)).orbit(7), bells.mul(postgain(0.54)).orbit(8), under.mul(postgain(0.25)).orbit(9), round.mul(postgain(0.66)).orbit(10), kit.mul(postgain(0.49)).orbit(11))
// or: recorded with grand.mul(postgain(0.65)).orbit(12), wood.mul(postgain(4.19)).orbit(12) (then without marimba), vibes.mul(postgain(0.96)).orbit(12) or ocarina.mul(postgain(0.74)).orbit(12),
// synths with rhodes.mul(postgain(1.05)).orbit(12) or glass.mul(postgain(0.90)).orbit(12)
stack(recorded, guitar.mul(postgain(1.42)).orbit(12))

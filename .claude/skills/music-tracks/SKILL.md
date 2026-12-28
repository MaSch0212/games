---
name: music-tracks
description: Use when composing, changing or replacing music for this app (a track for a new game or mode, a variation such as Zen or Rush, a different lead, length or mood, a holiday tune), or when rendering, mixing or checking the scores in tools/audio/music. Covers the owner's taste, the house style, how a score is written in Strudel, the instruments, the render and mix commands, what to measure, and how a track gets into the app. Not for sound effects (docs/audio.md, tools/audio/made.mjs).
---

# Making music for the games

A track is a score for [Strudel](https://strudel.cc) (JavaScript patterns) that is rendered to an MP3. The app plays the file; no
part of Strudel ships (it is AGPL). You cannot hear the result. Compose by the rules below, measure what can be measured, say
plainly that you have not heard it, and let the owner listen before it goes into the app.

Read first: the two scores closest to what you want in `tools/audio/music/scores/`, and `scores/lib.js` (all helpers, about 80 lines).

## What the owner likes

- **Calm, not catchy.** The model is the music of Shapez: electronic, unhurried, something to think to. It must not ask for attention.
- **Low leads.** High notes distract while solving puzzles: the tune stays at or below C5 (B♭4 is a good top), D5 for a moment at most.
- **Recorded instruments for the tune**, the grand piano above all. They were picked over every synth lead.
- **No gliding or wobbling synth lead**: heard as "a UFO". No vibrato, no slides between notes, no pure sine high up.
- **Long and varied**: 3½ to 4 minutes, so it does not get boring; parts that come and go, some quicker runs.
- **Every place sounds different**, at once: tune, chords, tempo, rhythm of the pulse and lead. Variations (Zen, Rush) keep the tune of their game.
- **The tune fits its place** (Crates pushes, Hive goes in sixes, Escape opens up). Take the feeling of the rules, not a joke
  about them: Escape has no clock in its rules, so no ticking.
- Flat and lifeless was the first draft's fault: one loop with everything always on. Movement in every layer cures it.

## The style

Six to nine parts, each with one job:

| Part | Job | Typical |
|---|---|---|
| pulse | 16ths (or 12ths) over the chord's notes, some rests; its filter opens and closes over the piece | `saws(pulse(orders, levels), per(filter))`, `round` where softer |
| pad | the chord held, wide, slow to come in | `pad(chords(levels), per(filter))` |
| low | roots, long at first, moving later | `low(bass(styles, levels))` |
| kit | soft kick, off-beat hats, a snap on 2 and 4; quiet, silent in the first section | `kick`, `hats`, `snap`, times `per(beat)` |
| lead | the tune, on the place's own instrument | `echo(vibes(sing(plan)))` |
| second voice | answers the lead, mostly in other sections | `grand(sing(plan))` |
| colour | one small thing that belongs to the place | Bubbles' `blips`, Hive's `hum`, Escape's `slides`, Marbles' `gears` |

**Form**: 11 to 17 sections of 8 bars over two to four chord plans (A returns, B and C contrast). The first section has pulse and pad,
the tune comes in the second, one or two valleys in the middle, the fullest part at two thirds or later, and the last section thins
out so the loop closes. Never two sections in a row with the same parts at the same levels. Leave some sections without a tune.

**Tempo**: 96 to 120 for a level, about two thirds of that for Zen (no kit, few notes, longer attacks and echoes), about 1.2 to 1.3 times
for Rush (kick on every beat, a `drive` or a busier pulse, runs).

**Chords**: four notes over a bass, close together between F3 and A4 so they move little. Leave out the note a semitone under a tune note.

## Writing a score

`scores/<name>.js` runs after `lib.js`. It sets `CPS` (cycles = bars a second: beats per minute / 240 in 4/4), `BARS`, one `piece({…})`,
`stems` (the parts) and `levels` (each part's loudness in LUFS; the whole is brought to −20 afterwards).

```js
const CPS = 104 / 240, BARS = 96               // BARS = 8 × the sections of form
const { eachBar, per, pulse, chords, bass, sing } = piece({
  shift: 0,                                    // semitones; write with F major's notes, shift moves everything
  unit: 8,                                     // eighths a bar: 8 for 4/4, 12 for four beats of three, 6 for 6/8
  form: 'A A B A C …', progs: { A: 'F Am Bb Bb Dm Am Gm C', … },   // eight chords a section, names from CHORDS in lib.js
  tunes: { a: 'a3:2 c4:2 f4:4 | e4:6 -:2 | …' },                   // eight bars; note:eighths, - rests
})
sing('- a a+ b. -')   // per section: - silent, a as written, a. only its long notes, a+ with a second voice below, a^ an octave up
per([.8, 1, …])       // one number a section
```

One score can make several tracks: `const T = [108, 72, 140][MODE]` (see `bubbles.js`).

Starting levels: lead and second −21.5, pad −25, low −24 (Rush −23), pulse −26 to −28, kit −28 (Rush −25), colour −28 to −33.

**Traps**, each of which cost a render:
- No template strings and no computed text in double quotes: Strudel reads both as its own notation. Build such text with `'…' + x` and `mini(…)`, as `eachBar` does.
- Room and delay belong to an orbit: every part has its own (mix.mjs writes that line).
- A stem that reaches 0 dB is clipped for good. Lower its `postgain` in `lib.js` or the score; `mix.mjs` reports it.
- A part that is silent for a whole track must be left out with `...(zen ? {} : { kit: … })`; `mix.mjs` reports it.

## Instruments

- Use the **VCSL** library only (`samples(…/vcsl.json)`, CC0) and Strudel's own synths. The `gm_…` sounds have unclear licences.
- Ready in `lib.js`: `grand`, `upright`, `epiano`, `vibes`, `chimes`, `woods` (marimba), `harp`, `flute` (ocarina), `strum` (strumstick), `psaltery`; `saws`, `glass`, `round`, `pad`, `low`.
- **Before a new one: `node tools/audio/music/tuning.mjs <name>`** (seconds). Vibraphone, marimba, hand chimes, harp, ocarina, strumstick and psaltery sound an
  octave above the note they are given; `octave()` in `lib.js` makes up for it. A whole row of 12.00 means that; a single 12.00 among zeros is
  only a loud overtone. More than ±0.10 from a whole number is out of tune: the kalimbas are, do not use them.
- The marimba is recorded very quietly (`postgain(8)`).

## Making the file

```
node tools/audio/music/check.mjs  <track …>   # a second: lengths, levels, tune notes a semitone over a chord note. Fix all of it
node tools/audio/music/render.mjs <track …>   # hidden Chrome, about a minute a track; --parts lead,pad renders only those again
node tools/audio/music/mix.mjs    <track …>   # levels, loop, -20 LUFS, MP3 into web/public/audio/music/, gains into the score
```

`<track>` is a file name from `tracks.mjs`; without one, all of them (about six minutes: run it in the background). Needs ffmpeg and Chrome or Edge;
the first run installs Strudel into `tools/out/music` (not in git). `check` first: a wrong bar found after rendering costs the whole render.

`mix.mjs` overwrites the app's file, and a new render is never the same to the bit (small random timings): do not remix a track nobody
asked to change, and put a file back (`git restore`) if you only tried something.

**Look at**: −20.0 LUFS; range 3 to 5; step at the seam under 0.01; sections that rise and fall (the first 3 to 6 dB under the fullest,
a valley or two), not one flat row; no `!` line.
If a tune does not fit its chord, first try another voicing of the chord: the notes the owner liked stay.

## Into the app

1. `tools/audio/music/tracks.mjs`: the file's name, its score and mode.
2. `web/src/shared/audio.ts`: `MUSIC` (track to file) and `KEY_OF` (the score's `shift`, so the interface's notes are in tune with it).
   Then `setMusic('<track>')` where the place starts (each game's `Game.tsx`, `Arcade.tsx`).
3. **A changed track gets a new file name** (`six-sides-2`), and the old file goes: the service worker keeps a file it has played for good. Raise
   `maxEntries` of the music cache in `vite.config.ts` when there are more than twelve.
4. `MUSIC_USED` in `web/src/shared/dev/sounds-used.ts` (key, where it plays), the music table in `docs/audio.md`, a changeset (`patch improve`).
5. `pnpm typecheck`, `pnpm exec vitest run web/src/shared`; play it at `/dev/sounds`.

Nothing to do for the loop or for coming back: the player loops the file and goes on where the track left off.

About 3 MB a track, in git and once per player: do not commit trial versions.

## Letting the owner choose

For anything new, make two or three clearly different versions (another lead, another tempo) and a page or files to listen to, with a
way to jump around in them, before touching the app. Ask for plain words ("too busy", "wrong instrument"), not theory. Take one remark at a
time to the part it means: "distracting" is usually the lead's height or level, "flat" a lack of movement, "artificial" a synth where a
recording should be, "boring" too few different sections.

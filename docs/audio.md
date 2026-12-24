# Audio: sound effects and music

What the games sound like, where every sound comes from, what was weighed against it and how the files are made.
The files are in `web/public/audio/` (licences in `web/public/audio/LICENSE.txt`); the code is `web/src/shared/audio.ts`.

To hear every sound and see where it is used: run the app in development and open **`/dev/sounds`**. Its words are in
`web/src/shared/dev/sounds-used.ts`; the test beside it fails when a sound is played in a game that is not listed there.

## Direction: soft, round, cosy

Both games look the same way: a dark night-blue page, glossy rounded tiles and bubbles, a round little character with
big eyes, warm amber accents, gentle animations (a tape-rewind for undo, small bumps on the counters). Nothing in it is
realistic, gritty or retro-pixel. The sound follows that:

- **Effects are clean, pitched and short.** Sine-like blips, glides and "bloops" for anything abstract (buttons, undo,
  pops); for things that are touched (a box pushed, a wall bumped) soft, hollow wooden knocks and a dull thud, like toy
  blocks. No noise bursts, no hiss, no buzzers, no realistic footsteps.
- **Music is a calm, cosy puzzle score**: one composer, one set, the same instruments (soft synth pads, piano, light
  percussion), different tempos for the menus and each game.
- **The win and loss jingles are short** (about 1 s): a pizzicato scale up and the same scale down. Plucked strings,
  like the plucks of pickups, swaps and Bubbles' bonus count-up. They fade out as soon as the level is left or played
  again, so the next level never starts with the last one's jingle.
- **One loudness for every effect**; steps and bounces that happen all the time are turned down in the code, not in the
  files, so the files stay comparable.

## Sources and licences

**The interface's sounds are made from scratch**, in code, for this app (see [The interface](#interface)): no source, no
licence of others. The rest is being replaced step by step in the same way; until then it is from the packs below.

Everything from others is **CC0** (public domain dedication): free to use, change and publish in an MIT project hosted for free,
with no attribution needed (it is given anyway in `LICENSE.txt`). Sounds licensed CC-BY-NC or under a store licence
were not considered.

| Source | Author | Licence | Used for |
|---|---|---|---|
| [Interface Sounds](https://kenney.nl/assets/interface-sounds) | Kenney | CC0 | Undo, tones in the games |
| [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Kenney | CC0 | Crates' steps, pushes and bumps; Bubbles' blasts |
| [Music Jingles](https://kenney.nl/assets/music-jingles) | Kenney | CC0 | Win and loss jingles |
| [Cozy Puzzle Stage Select](https://opengameart.org/content/cozy-puzzle-stage-select) | MintoDog | CC0 | Music: start page, overviews, settings |
| [Cozy Puzzle In-Game 2](https://opengameart.org/content/cozy-puzzle-in-game-2) | MintoDog | CC0 | Music: a Crates level |
| [Cozy Puzzle In-Game 1](https://opengameart.org/content/cozy-puzzle-in-game-1) | MintoDog | CC0 | Music: a Bubbles level |

Two creators besides our own: Kenney for the games' effects and both jingles (most from one pack, Interface Sounds, which was made
as one set) and MintoDog for all music.

## Measurements

`tools/audio/analyze.mjs` measures each candidate: length, attack (to the loudest 10 ms), decay (to −30 dB), sample peak,
the loudest 100 ms as plain RMS and K-weighted (perceived loudness of a short sound), the spectral centroid (where the
energy sits: low = dull, high = bright) and the share of energy below 300 Hz and above 4 kHz. `tools/audio/sheet.mjs`
draws several candidates as one spectrogram to compare their timbre by eye (harmonic lines = tonal, smear = noise).

What decided:

- Kenney's interface sounds fall into clear families. **Tonal** (thin lines on the spectrogram, centroid 0.5–2.5 kHz,
  next to nothing above 4 kHz): `glass_*`, `drop_*`, `pluck_*`, `confirmation_*`, `question_*`, `toggle_*`,
  `maximize_/minimize_006–009`. **Noisy** (broadband smear, 50–90 % of the energy above 4 kHz): `open_*`, `close_*`,
  `scratch_*`, `scroll_*`, `back_*`, `click_*`, `error_001/007/008`. Only the tonal family is used.
- `drop_002/003` fall in pitch from about 1 kHz in 60 ms: a bubble's "bloop". `drop_004` rises: the shot.
- Impacts: `impactWood_light` is a hollow knock at 300–600 Hz with 50 ms decay (a light wooden box);
  `impactPlank_medium` rings broadband for 0.7 s (too harsh); `impactSoft_medium` sits almost all below 300 Hz (a soft
  thud that never gets annoying, for running into a wall); `footstep_*` are realistic and noisy (rejected: they would be
  the only realistic sound); `impactGeneric_light` is a short tonal knock at 600–950 Hz, close to the wooden box but
  lighter: the step.
- Music: all MintoDog tracks are mixed alike (−11.2 to −12.1 LUFS, 1–2.4 LU range, centroid 330–480 Hz: warm, little
  top end) and every loop is a whole number of bars (Stage Select 76.8 s = 128 beats at 100 BPM, In-Game 2 128 s = 192
  beats at 90 BPM, In-Game 1 130.2 s = 256 beats at 118 BPM), so they loop cleanly.
- Jingles: `tools/audio/contour.mjs` traces the strongest pitch of each note. Kenney's `PIZZI02` climbs a scale
  (260 → 476 Hz, about C4 to B♭4, 0.96 s) and `PIZZI01` runs the same scale down (1.0 s): a matched pair.
  MintoDog's Clear jingle (used at first) is one dense phrase of 4.2 s with no clean place to cut, and it was still
  playing at the start of the next level.

## The shortlist

Chosen sound, then the alternatives that were compared. Variants (`-1`, `-2`, …) are picked at random, and the code
varies the pitch a little, so a repeated sound never sounds mechanical.

### Interface

Made from scratch: `tools/audio/made.mjs`, with the small synthesizer in `tools/audio/synth.mjs`. The interface is a **toy
box**: wooden blocks and a small xylophone, for buttons that stand up from the page and go down when pressed. Three sets
were compared by ear (wood, bubbles, music box); the owner chose wood on 2026-12-24. The other two are in the git
history (`tools/audio/drafts/menu-sets.mjs`).

| Id | Heard | Notes |
|---|---|---|
| `tap` (any button), 3 takes | The button goes down, and softly comes back up | F5, then C6 at a fifth of the level |
| `choose` (a tab, an option), 3 takes | One clear block | C6 |
| `on` / `off` (a switch, a button that stays down) | Up / down a fourth | C5 F5 / F5 C5 |
| `open` / `close` (a dialog, a link / back) | Up / down the chord | F5 A5 C6 / C6 A5 F5 |
| `slide` (the effects' volume), 3 takes | One short block | A5 |
| `found` (achievement, new outfit) | Up the chord to a high note that rings on | C5 F5 A5 C6, F6 |

**In tune with the music.** Measured from the files: the menus' track is in F major, Crates' in E flat minor (the notes of
G flat major), Bubbles' in G major. All are tuned to A = 440 Hz within 4 cents. So the interface is written in F major and
`audio.ts` moves it up one semitone over Crates' track and two over Bubbles' (`KEY_OF`). These sounds do not get the random
change of pitch the others have (up to half a semitone, out of tune); takes and a little loudness vary instead.
A new track needs its entry in `KEY_OF`.

### Both games

| Id | Chosen | Why | Alternatives |
|---|---|---|---|
| `undo` | Interface `minimize_007` | Short falling glide: going back | `back_003` |
| `restart` | Interface `minimize_006` | A longer, wobbling fall: everything back | `minimize_008` (used for `fall`) |
| `fall` (box into a hole, bubbles dropping) | Interface `minimize_008` | Low falling sweep: something drops away | `impactSoft_heavy` (no pitch, no "away") |
| `win` | Kenney Music Jingles `PIZZI02` | A rising pizzicato scale, 1 s: a clear "done", over before the next level | MintoDog Cozy Puzzle Clear (5.6 s, same band as the music, but too long; used first), `STEEL02` (rising too, but steel drums are a new, tropical timbre), `PIZZI10` (rises less) |
| `lose` | Kenney Music Jingles `PIZZI01` | The same scale falling: pairs with `win` | MintoDog Cozy Puzzle Failure (6 s), `PIZZI11`, `PIZZI14` (falling, shorter or lower) |

### Crates

| Id | Chosen | Why | Alternatives |
|---|---|---|---|
| `step` | Impact `impactGeneric_light` ×5 | Light tonal knock; played quietly | `footstep_carpet/snow/wood` (realistic, noisy), `tick_004` |
| `push` | Impact `impactWood_light` ×5 | Hollow wooden knock, a toy crate | `impactPlank_medium` (long and harsh), `impactWood_medium` (heavier) |
| `bump` (wall) | Impact `impactSoft_medium` ×3 | Dull, low, short: a gentle "no" | `bong_001`, `error_004` (used for lasers) |
| `target` (box on its target) | Interface `glass_001` | Clean sine "ding" with a short ring | `pluck_001` (used for pickups), `confirmation_001` (too long for every box) |
| `pickup` (key, magnet) | Interface `pluck_001` | Plucked, bright: "got it" | `glass_002` |
| `click` (lock, latch, door) | Interface `toggle_002` | Two-tone mechanism | `switch_002` (noise click) |
| `teleport` | Interface `maximize_006` | Rising wobble: a little magic | `maximize_008`, Digital Audio `phaseJump` (sci-fi, rejected) |
| `zap` (a laser refuses the move) | Interface `error_004` | Quick falling chirp, tonal | `error_001/007` (buzzers), Digital Audio `zap1` (sci-fi) |
| `stuck` | Interface `question_004` | Two notes down: "uh-oh", not an alarm | `error_007` (buzzer), `question_002` |
| `tip` | Interface `maximize_007` | Short rising glide: an idea | `question_001` (falls) |

### Bubbles

| Id | Chosen | Why | Alternatives |
|---|---|---|---|
| `shoot` | Interface `drop_004` | A rising "bwoop" | `drop_001` (rises to 10 kHz, shrill) |
| `bounce` (side wall) | Interface `glass_005` | Tiny bright tick; played quietly | `tick_004` |
| `land` (sticks, nothing pops) | Interface `bong_001` | A soft low "bong" | `impactSoft_medium` (used for Crates' wall) |
| `pop` | Interface `drop_002`, `drop_003` | Falling bloops: bubbles popping; a chain rises in pitch | `glass_*` (too clean for a bubble) |
| `blast` (blast and bomb bubbles) | Impact `impactSoft_heavy` ×3 | Deep soft boom, no crackle | `impactPunch_heavy` (violent) |
| `swap` | Interface `pluck_002` | Softer pluck | `toggle_001` (used for the interface) |
| `star` (each star coming in on the win screen) | Interface `select_004` | A bright tick; played at 1, 1.26 and 1.5× (a major chord climbing), each as its star pops in | `select_003` (higher, sharper), `glass_001` (glassier, not the set's tick) |
| `stamp` (each badge landing on the win screen) | Impact `impactWood_heavy_000`–`002`, with `target` an octave up | A thud as the stamp hits (the stars shake with it), then the ding of a box on its target: the badge is earned. The Optimal badge dings an octave higher | `impactPunch_medium` (too muffled), `impactPlate_light` (rings like metal) |
| `bonus` (each bubble left at a win) | Interface `pluck_001` | Rising in pitch, bubble by bubble | `confirmation_*` (too long to repeat) |

### Music

| Where | Chosen | Alternatives |
|---|---|---|
| Start page, overviews, settings, editor | MintoDog Cozy Puzzle Stage Select (100 BPM) | Cozy Puzzle Title (95 BPM, more of an intro) |
| A Crates level | MintoDog Cozy Puzzle In-Game 2 (90 BPM, the calmest: for thinking) | In-Game 3 (108 BPM) |
| A Bubbles or Jewels level | MintoDog Cozy Puzzle In-Game 1 (118 BPM, the liveliest: an action game) | In-Game 3 (108 BPM) |
| — | — | CleytonKauffman Snow Theme (CC0, another composer, mixed 20 dB quieter, a different sound: rejected) |

## Why these work together

- **One timbre family per place.** The interface is wood, made as one set. In the games, every effect but four is from Kenney's Interface Sounds, made as one set with the same
  synth: sine-like tones, the same short attack (0 ms), decays of 50–300 ms, energy between 0.3 and 2.5 kHz. The four
  others (steps, pushes, bumps, blasts) are from Kenney's Impact Sounds, chosen from its softest, warmest impacts, all
  below 1 kHz: they read as the same toys being touched.
- **Meaning is carried by pitch direction** across both games: rising = good or forward (shoot, open, tip, teleport,
  found), falling = back or away (undo, restart, close, fall, stuck). A player learns it once.
- **The same event sounds the same in both games**: undo, restart, things falling away, the win and the interface.
- **Music from one composer and one set.** The jingles are plucked strings, like the plucks among the effects; the
  music ducks under them for their second and comes back at once when they fade out.
- **Levelled**: every effect and both jingles at −18 dB (K-weighted, loudest 100 ms, within ±0.5 dB), the music at
  −20 LUFS; the code then sets what happens all the time (steps, bounces) lower.

## A muted phone stays silent

A web page cannot read a phone's ringer switch. `web/src/shared/audio.ts` asks instead for an ambient audio session
(`navigator.audioSession.type = 'ambient'`, Safari 16.4 and later): iOS then silences the app's effects and music with
the switch, as it does a game app's, and the player's own music plays on under ours. Android has no such switch for
media (its media volume applies), and other browsers without the session keep to the app's own switches in the
settings.

The first start asks about sound for every player: both channels start muted, their sliders already at the usual volumes (effects 50 %, music
25 %, drawn grey), and a dialog (`web/src/shared/SoundSetup.tsx`) offers the two volume rows of the settings page (`VolumeRow.tsx`). A tap on a speaker or a
moved slider turns that channel on, heard at once: effects with a sound at the new volume, music by itself. Whatever is set there stays; Done
without a touch keeps the app silent. A muted channel always keeps a volume, so its speaker never turns on silence (one drawn to 0 comes back at the usual volume). It is asked
once per browser (`games.soundSetup` in localStorage), so players who had the app before are asked once too.

## Every feature is heard

- **Buttons** play the interface's `tap` by themselves; `open`, `choose`, `on` and `off` follow from what they are
  (`uiSoundFor`: a link, a tab or option, a switch or a button with `aria-pressed` that stays down; one of several choices
  made with `aria-pressed` needs `data-sfx="choose"`), and `data-sfx` sets another or none (for a button whose action plays its own sound).
- **Crates**: `web/src/crates/game/sounds.ts` lists every flag a move's event can carry and every tile kind, each
  with its sound or why it has none (`moveSounds` plays them, in time with the renderer). Doors are heard as they open
  and shut, crumbling floor as it gives way.
- **Bubbles**: `web/src/bubbles/game/sounds.ts` lists every field of a shot's result and every special bubble;
  `landSound` in `renderer.js` plays them.
- **Jewels**: `web/src/jewels/game/sounds.ts` lists every field of a move's step and the moves themselves; it has no sound
  of its own: lines ring like a box on its target, higher with every step of a cascade.
- The `sounds.test.ts` next to each reads the engine and fails for anything new without an entry.
- New mechanics take a sound the app already has where one fits, at another pitch or level (ice: `bounce` up high and
  soft; a belt: `click` low; a row breaker: `blast` higher and softer), so the set stays small and of one style.

## Making the files

`node tools/audio/build.mjs <download folder> web/public/audio` makes every file from the packs above (needs `ffmpeg`
on the PATH; the download folder holds each Kenney pack unzipped under its page's name, e.g. `interface-sounds/`, and
MintoDog's files under `music/`; Kenney's Music Jingles under `music-jingles/`).
The interface's sounds need no pack: `node tools/audio/made.mjs web/public/audio/sfx` writes them (and `build.mjs` does too),
levelled the same way. The same numbers give the same sound every time.
For each effect from a pack: trim the silence at both ends, 2 ms fade-in and 10 ms fade-out, pad
to at least 0.2 s (very short MP3 files do not open everywhere), level to −18 dB with a peak limiter at −1 dBFS,
encode mono MP3 at 96 kbit/s (the jingles too). Music: linear gain to its LUFS target (keeps the dynamics and the
loops), stereo MP3 at 112 kbit/s. MP3, because every browser decodes it.

A new sound for the interface: made in `made.mjs`, of the same blocks and in F major. For a game: pick it from the same packs where possible, compare it with `sheet.mjs` against the sounds it stands
next to, add it to `build.mjs` and to the table above.

### Making a song loop

`node tools/audio/loop.mjs <song.wav>` cuts a seamless loop out of a song that was not made as one (a generated
track, say). It finds the tempo and the beats, then the two points a whole number of bars apart, both in the steady
part of the song (not the intro, not a fade-out), where the two bars before and after each point sound the most alike
(the notes playing and the timbre). It aligns the end to the start to the sample and blends the seam with what
followed the end in the song (0.25 s, `--fade`), so a reverb tail carries over. It lists the best candidates with
their match (1 = the same; how low a match still sounds seamless is not measured yet: listen to the seam) and writes `<song>.loop.wav` and
`<song>.loop.seam.wav` (the loop's last 8 s, then its first 8 s: the seam, to listen to). `--pick N` writes another
candidate; `--bpm` corrects a tempo detected at half or double; `--min` and `--max` set the length (40 to 240 s).

Any format ffmpeg reads works, MP3 included: both cut points lie inside the song, so the silence MP3 adds at its ends does not matter. Tested on MintoDog's tracks, which
are loops already: three copies of Stage Select gave 153.600 s (two loops), and In-Game 1 with an intro and a fade
added gave 130.17 s, its own loop.

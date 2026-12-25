# Audio: sound effects and music

What the games sound like, where every sound comes from, what was weighed against it and how the files are made.
The files are in `web/public/audio/` (licences in `web/public/audio/LICENSE.txt`); the code is `web/src/shared/audio.ts`.

To hear every sound and see where it is used: run the app in development and open **`/dev/sounds`**. Its words are in
`web/src/shared/dev/sounds-used.ts`; the test beside it fails when a sound is played in a game that is not listed there.

## Direction: soft, round, cosy

Both games look the same way: a dark night-blue page, glossy rounded tiles and bubbles, a round little character with
big eyes, warm amber accents, gentle animations (a tape-rewind for undo, small bumps on the counters). Nothing in it is
realistic, gritty or retro-pixel. The sound follows that:

- **Effects are a toy box**: wooden blocks and a small xylophone for the interface and Crates, soft drops for Bubbles,
  cut stones and glass for Jewels, big blocks on stone for Escape, chimes for what is earned. Short, round, a little playful. No hiss, no buzzers, nothing realistic.
- **Music is a calm, cosy puzzle score**: one composer, one set, the same instruments (soft synth pads, piano, light
  percussion), different tempos for the menus and each game.
- **The win and loss jingles are short** (about 1 s): the xylophone up to a high note over a low one, and slowly down
  again. They fade out as soon as the level is left or played again, so the next level never starts with the last one's.
- **One loudness for every effect**; steps and bounces that happen all the time are turned down in the code, not in the
  files, so the files stay comparable.

## Sources and licences

**Every effect and both jingles are made from scratch**, in code, for this app: no recordings, no source, no licence of
others. (Until December 2026 they were from Kenney's CC0 packs; the list and why each was chosen is in this file's history.)

The music is **CC0** (public domain dedication): free to use, change and publish in an MIT project hosted for free,
with no attribution needed (it is given anyway in `LICENSE.txt`). Sounds licensed CC-BY-NC or under a store licence
were not considered.

| Source | Author | Licence | Used for |
|---|---|---|---|
| [Cozy Puzzle Stage Select](https://opengameart.org/content/cozy-puzzle-stage-select) | MintoDog | CC0 | Music: start page, overviews, settings |
| [Cozy Puzzle In-Game 2](https://opengameart.org/content/cozy-puzzle-in-game-2) | MintoDog | CC0 | Music: a Crates, Hive or Escape level |
| [Cozy Puzzle In-Game 1](https://opengameart.org/content/cozy-puzzle-in-game-1) | MintoDog | CC0 | Music: a Bubbles or Jewels level |

A loop of our own is a draft (`tools/audio/drafts/six-sides.mjs`, with six leads to choose from; before it `hive-music.mjs`; the same piece in Strudel: `strudel/six-sides.js`, two full-length pieces beside it, `six-sides-long.js` for two pianos and the electronic `quiet-machine.js`; and in the style of the latter a tune for every place, `strudel/games/`: menu, Crates, Bubbles, Hive, Jewels, Escape, with Zen and Rush as modes of Bubbles and Jewels), not in the app: if the app goes that way, all tracks
are replaced together, so they sound alike.

## Measurements

`tools/audio/analyze.mjs` measures a sound: length, attack (to the loudest 10 ms), decay (to −30 dB), sample peak,
the loudest 100 ms as plain RMS and K-weighted (perceived loudness of a short sound), the spectral centroid (where the
energy sits: low = dull, high = bright) and the share of energy below 300 Hz and above 4 kHz. `tools/audio/sheet.mjs`
draws several as one spectrogram to compare their timbre by eye (harmonic lines = tonal, smear = noise);
`tools/audio/contour.mjs` traces the strongest pitch of each note.

- A phone's speaker plays next to nothing below 300 Hz: what is low (bump, blast, stamp) has a part above that too.
- Music: all MintoDog tracks are mixed alike (−11.2 to −12.1 LUFS, 1–2.4 LU range, centroid 330–480 Hz: warm, little
  top end) and every loop is a whole number of bars (Stage Select 76.8 s = 128 beats at 100 BPM, In-Game 2 128 s = 192
  beats at 90 BPM, In-Game 1 130.2 s = 256 beats at 118 BPM), so they loop cleanly.

## The sounds

All in `tools/audio/made.mjs`, with the small synthesizer in `tools/audio/synth.mjs`. Takes (`-1`, `-2`, …) are picked at
random, never the same twice in a row. **In key**: a note in F major that follows the music (below); the others vary
their pitch a little instead. Where each is used, at what pitch: `/dev/sounds`.

### Interface

The interface is a **toy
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
G flat major), Bubbles' in G major. All are tuned to A = 440 Hz within 4 cents. So every note is written in F major and
`audio.ts` moves it up one semitone over Crates' track and two over Bubbles' (`KEY_OF`). The sounds that are notes (`TUNED`) do not get
the random change of pitch the others have (up to half a semitone, out of tune); takes and a little loudness vary instead.
Played at another `rate`, a note must land on another of F, G, A, C, D: 1.122 (2 semitones up), 1.26 (4), 1.335 (5), 1.5 (7),
2 (12), 0.749 (5 down), as fits its own notes. A row of any length climbs with `climb(k, n)`.
A new track needs its entry in `KEY_OF`.

### Every level

| Id | Heard | In key |
|---|---|---|
| `undo` | A block backwards: its ring first, then the knock | yes |
| `restart` | A run of four blocks backwards, down to a low F | yes |
| `tip` | A small chime up to a high one: an idea | yes |
| `stuck` | Two blocks, a third down: "uh-oh", not an alarm | yes |

### Crates (wood)

| Id | Heard | In key |
|---|---|---|
| `step`, 5 takes | A small padded knock; played quietly | |
| `push`, 5 takes | A hollow box knocked, sliding on, set down | |
| `bump`, 3 takes | A dull, short thud: a gentle "no" | |
| `target` | The box set down, and a block with a chime over it | yes |
| `pickup` (key, magnet; all honey found in Hive) | Two quick chimes up: "got it" | yes |
| `click` (lock, latch, belt; an empty cell in Hive) | A latch: click, clack | |
| `teleport`, 2 takes | Drawn away: a breath through a hollow, higher in quickening pulses, and gone; as long as the jump on the board. No chimes (those mean success), no tap at the end (something dropped) | |
| `zap` (a laser refuses the move), 2 takes | A crackle that thins out, and the knock of the box that stays | |
| `fall` (a box into a hole), 2 takes | Over the edge, the air of the fall, a deep wooden landing that tumbles once more | |
| `glide` (sliding on ice), 3 takes | A smooth hiss with a glassy edge that swells and thins out; quiet | |
| `crumble` (the floor gives way), 3 takes | Small stones break off and trickle down | |
| `paint` (a box painted; in Bubbles a bubble takes a colour), 3 takes | A brush full of paint, put down wet and drawn across | |

### Bubbles (drops)

| Id | Heard | In key |
|---|---|---|
| `shoot` | A toy cannon: a round thump, the hollow barrel, a puff of air; nothing sharp | |
| `bounce`, 3 takes | A small rubber ball on the wooden wall; played quietly | |
| `land`, 3 takes | Soft against soft: one round low tap without any noise over it (crunchy) | |
| `pop`, 4 takes | The skin snaps and the air shoots out; a chain rises | |
| `blast`, 3 takes | A deep soft boom, drops flying off | |
| `swap`, 2 takes | Out of the barrel, past each other, into it: two soft taps with air between | |
| `drop` (bubbles that lost their hold), 3 takes | A handful tumbling away, each lower and further off; twice when more than six fall | |
| `melt` (ice), 2 takes | A small crack, and a drip into the wet | |
| `stone` (a countdown runs out), 2 takes | A dry grinding, and the weight that closes it: bad news | |
| `bonus` (each bubble left at a win) | A drop with a little chime, climbing the key note by note | yes |

### Hive

| Id | Heard | In key |
|---|---|---|
| `honey` (a honey cell opened), 3 takes | A small sticky smack, and a round warm drop (C5) | yes |

### Jewels (cut stones and glass)

| Id | Heard | In key |
|---|---|---|
| `gem` (a jewel picked up), 3 takes | One small hard click with a glassy edge; quiet | |
| `trade` (two swapped, a block turned), 3 takes | Apart, along, and each into its new place; as long as on the board | |
| `match` (a line cleared), 3 takes | Three glasses ring right after each other, all F: a cascade climbs the key with `climb` | yes |
| `settle` (a jewel touches down), 3 takes | One jewel lands on another: a single glassy clink at the moment it touches down; they fall a little after each other (`fall` in `blasts.js`), so each is heard; no body under it, that sounds woody; quiet | |
| `thunder` (a Thunder), 2 takes | A crack, and the sky rolls after it | |
| `prism` (a Prism) | A row of glasses up two octaves; then `match` for each jewel its light reaches | yes |
| `away` (a lantern gets away) | Paper flutters, each lower, softer and further off | |
| `shuffle`, 2 takes | The whole tray poured out and back in | |

An Ember is `blast`, frost `melt`, a stone `crumble`, a chain `click`, a key at the bottom `pickup`: the same things as in the other games.

### Escape (big wooden blocks on stone)

| Id | Heard | In key |
|---|---|---|
| `block` (put down; higher and softer: taken hold of), 3 takes | A heavy block on the floor, lower than Crates' boxes | |
| `rub` (a cell further), 5 takes | A short rub along the floor; quiet | |
| `leave` (out through its exit), 3 takes | In with a knock, over the rollers, faster and further off, gone; `target` over it, a note higher with each block | |
| `peel` (its outer colour comes off), 2 takes | A shell splits, two halves drop | |
| `smash` (a crate), 2 takes | It bursts, its boards clatter down | |
| `gate` (an exit shuts; higher: turns to its other colour; softly: the shutters with every move), 2 takes | Down its groove, and closed | |

Ice and frozen exits are `melt`, paint `paint`, locks `click`, a bomb `blast`.

### The win screen

| Id | Heard | In key |
|---|---|---|
| `win` | The xylophone up to a high F over a low one | yes |
| `lose` | Slowly down to a low F: over, not sad | yes |
| `star` | A block and a chime; at 1, 1.26 and 1.5×: the key's own chord, a note per star | yes |
| `stamp`, 3 takes, with `target` above it | A heavy wooden stamp with weight below it, louder than the rest, then the ding of a box on its target: the badge is earned. The Optimal badge dings higher | |

### Music

| Where | Chosen | Alternatives |
|---|---|---|
| Start page, overviews, settings, editor | MintoDog Cozy Puzzle Stage Select (100 BPM) | Cozy Puzzle Title (95 BPM, more of an intro) |
| A Crates, Hive or Escape level | MintoDog Cozy Puzzle In-Game 2 (90 BPM, the calmest: for thinking) | In-Game 3 (108 BPM) |
| A Bubbles or Jewels level | MintoDog Cozy Puzzle In-Game 1 (118 BPM, the liveliest: an action game) | In-Game 3 (108 BPM) |
| — | — | CleytonKauffman Snow Theme (CC0, another composer, mixed 20 dB quieter, a different sound: rejected) |

## Why these work together

- **One set of parts.** The same blocks, chimes, drops and knocks make every effect, so a door in Crates and a dialog
  open alike, and each game keeps its own material: wood in Crates, drops in Bubbles, glass in Jewels, heavy blocks in Escape.
- **No bare gliding tones**: a tone that slides up or down by itself sounds like a machine (the owner's ear, 2026-12-24:
  seven effects were made anew for it). A real sound is something touched (`contact`), a body that answers (`strike`, `knock`,
  `skin`) and air (`air`: noise through a hollow, which may glide). A glide is fine as the weight under those, as in `shoot`.
- **Meaning is carried by pitch direction** across both games: rising = good or forward (shoot, open, tip, teleport,
  found), falling = back or away (undo, restart, close, fall, stuck). A player learns it once.
- **The same event sounds the same in both games**: undo, restart, paint, the win and the interface.
- **Music from one composer and one set.** The jingles are in the key of the track; the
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
- **Jewels**: `web/src/jewels/game/sounds.ts` lists every field of a move's step and the moves themselves; the renderer
  plays them, each as it is seen.
- **Escape**: `web/src/escape/game/sounds.ts` lists everything a move can do and every extra; `moveSounds` plays them.
- The `sounds.test.ts` next to each reads the engine and fails for anything new without an entry.
- New mechanics take a sound the app already has where one fits, at another pitch or level (a belt: `click` low; a row breaker: `blast` higher and softer), so the set stays small and of one style. It fits when it is
  the same thing that happens, not only a similar moment: a wooden landing is no bubble, a rubber ball is no ice.

## Making the files

`node tools/audio/made.mjs web/public/audio/sfx` makes every effect and both jingles (needs `ffmpeg` on the PATH). The same
numbers give the same sound every time. Each is levelled to −18 dB with a peak limiter at −1 dBFS and encoded as mono MP3
at 96 kbit/s, at least 0.2 s long (very short MP3 files do not open everywhere).

`node tools/audio/build.mjs <download folder> web/public/audio` makes those and the music, from MintoDog's files under
`music/` in the download folder: linear gain to its LUFS target (keeps the dynamics and the loops), stereo MP3 at
112 kbit/s. MP3, because every browser decodes it.

A new sound: made in `made.mjs` from the parts there, of its place's material, in F major if it is a note (then into
`TUNED` in `audio.ts`). Compare it with `sheet.mjs` and by ear on `/dev/sounds` with the sounds it stands next to, and add it
to the tables above and to `sounds-used.ts`.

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

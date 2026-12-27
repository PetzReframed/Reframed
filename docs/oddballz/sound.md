# Oddballz: sound

[Documentation](../README.md) | [Oddballz](README.md)

The original sound model, a defect in its sound-start cache, and how the playpen loads sounds.

## Original sound model (milestone 10)

Read from the decompiled program (the same WAD as
[the sound-start defect](bugs/original/failed-sound-start-writes-past-the-cache.md)). The original was not run, and the HMI
library (`SOSLIBOD.DLL`) itself was not read; only the program's calls into it were.

**Two outputs, chosen per sound in `1018:1580`.** Every sound in the program (creature sounds, toy and shelf
cues, the funnel, Pop Box tunes) goes through this one routine on a sound owner. Each creature, toy and the
shelf has its own owner; all owners share one device. The routine picks the output like this:

1. The HMI mixer, when all of these hold: the program is not in screen-saver mode (`DS:210a` is 0), the HMI
   driver is open and not disabled (`1018:1f55`: `DS:0d92` is 0 and `11c8:03c9` reports a driver), and the
   driver was opened by this routine (`DS:6a74`).
2. Otherwise Windows `sndPlaySound` with flags 7 (asynchronous, from memory, no default sound).

`DS:210a` has one reader (`1090:0f63`) and three writers: `11b0:1a58` sets it to 1 beside the message
"Entering Screen saver Mode", and `11b0:2772` and `11c0:18ed` clear it when the screen saver ends. The playpen
therefore runs with 0. The screen saver always uses `sndPlaySound`; the mixer is a playpen-only path. The
earlier note in the port that the mixer belongs to the screen saver had this the wrong way round.

**The playpen opens the mixer by default.** On each sound in playpen mode, `1018:1580` calls `1018:1167` when
the setting at shell `+444` is not 0. That setting is the INI key "Want Sound Mixing" (string 1149, key index
0x95), read at start-up with default 1. `1018:1167` opens the HMI digital driver (`11c8:0015`, no MIDI) if it
is not open yet. A failure other than error `0x320004`, or more than 20 failed tries, disables the mixer for
the session and the program falls back to `sndPlaySound`. So an ordinary installation with a working sound
card mixes in the playpen; a machine where the driver cannot open, or an INI with the key set to 0, does not.

**Rules with the mixer (the default playpen case).**

- A new sound does not cut another. Sounds from different owners, and direct sounds from the same owner, play
  together.
- A sound is dropped (not delayed) when 7 samples are already playing in the driver, when 26 of the program's
  40 cache rows are in use, or when no cache row is free. A finished row stays counted for at least 2 seconds,
  and rows are only released during a later sound request.
- A loaded sample is found again by the sound's number alone (by its file name for a request that names a file),
  and every row loses its number when an owner takes another sound table (`1018:07b1`). Port addition for several
  creatures out, each with a table of its own: a row a creature's owner loaded serves a creature's owner only for
  the same file, and the count of rows in use is kept when a creature unit is made during play
  ([several creatures out](several-creatures-out.md#several-creatures-out), "The mixer's cache of samples").
- The loop count of the request is honoured, capped at 100 repeats. The Pop Box tune asks for 1000 and so
  plays 101 times unless stopped.
- Pan, pitch and volume in the request are not read. The routine writes fixed values (`0x7fff` and `0x8000`)
  to every sample. Only the loop count, the sound number and the file-name flag are used.
- There is no priority between sounds.

**Rules with `sndPlaySound` (screen saver, or mixer unavailable).** One sound at a time for the whole program:
a new sound from any owner replaces the one playing. No looping. The three buffers at `DS:6a66` are a ring
that keeps the last three files in memory; they are not three channels.

**Rules common to both.**

- Sound off: nothing plays when the option for this mode is off ("Oddballz Sound Effects" `+432` in the
  playpen, "Want Screen Saver Sounds" `+2da` in the screen saver), when the window is minimised (`+216`), or
  in the slide show (`+2d8`).
- Voice: a file whose second-last path character is `v` is a voice. A voice is refused (status 6) while the
  same owner's earlier voice has not reached its end time. Every shipped sound name ends in `.WAV`, so as read
  this test never matches for them.
- Queue (`1018:1061` adds, `1018:10c3` starts): up to 30 requests per owner. The first waits until the owner
  has neither a voice nor another sound still inside its end time, then starts through the same routine. It is
  removed whether or not it was accepted. The script verbs `soundQueue1..5` use the queue; `soundPlay1..5` and
  most toy cues start directly and do not wait.
- End times are estimates from the file size and the clock, not signals from the device.
- Stop (`1018:1f02`): silences the whole device (all mixer samples, or the current `sndPlaySound`), not only
  the caller's sound, and makes every owner forget its running sounds. `soundEmptyQueue0` (`1018:1f44`) only
  empties the caller's queue.
- No streaming or MIDI is used. The program's HMI stream helpers (`11c8:0877` to `11c8:0b70`) have no callers.

**The sample loader (`11c8:057e`), read on the second pass.** With the mixer, a file is loaded whole and
described to the library by fixed offsets, as if every file had one 44-byte header: the first four bytes are
compared with a constant at `DS:051c` (status 2 when different; the constant is taken to be `RIFF`), the
format word at `0x14` must be 1 (status 3), the rate is the DWORD at `0x18`, the sample size the word at
`0x22`, the channel count the word at `0x16`, the samples start at `0x2c`, and the length is the DWORD at
`0x28` less `0x2c`, held to the file size less `0x36`. A missing file gives status 1. Two consequences follow
for the shipped recordings (1,723 files, all 8-bit mono PCM at 22,050, 22,255 or 11,025 Hz): a plain file
plays without its last 44 bytes, and the 27 files with a `fact` chunk before `data` play from inside that
chunk (12 bytes that are not sound) to 10 bytes before the end. `1018:1580` then writes 1 over the field the
loader filled with the channel count, before every start.

**"Want Sound Mixing" is not in a dialog.** Shell `+444` has one writer, the INI read at start-up
(`FUN_1020_01bb(0x95,1,…)`), and one reader, `1018:1580`. No call writes INI key `0x95`, and the text occurs
once in the program, as the key name. The port keeps the default 1 and adds no control.

**What the port does.** The mounted playpen now takes the mixer path:

- `shelf-sound.js` starts `DS:0d92`, `DS:0d94` and `DS:6a74` at 0 and supplies the host side of the HMI calls
  that `sound-admission.js` makes: the driver open, the ready flag, the last error, the sample loader above
  with its three statuses, the block size, start and stop-all. The first admitted sound opens the mixer.
- `sound-wave.js` has a second device, `createOddballzMixerDevice`. Each started sample is its own Web Audio
  source on the output; the device counts the sounding samples for `SOSDIGISAMPLESPLAYING`, repeats a sample
  `loop` more times after the first playing, runs the sample's completion callback when it ends, and silences
  everything on stop-all. The three drop limits, the loop cap of 100, the end times, the queue and the stop
  rule stay in `sound-admission.js` and `sound-queue.js`, which did not need them changed.
- The Pop Box (loop 1000, so 101 playings unless stopped) and the Atomic Ball (loops 3 and 10) already asked
  for their loop counts; they are now honoured because their requests reach the mixer.
- The one-slot `sndPlaySound` output stays. `1018:1580` selects it when shell `+444` is 0, and when the output
  handed to the sound service has no mixing services: that is treated as a driver that does not open, so
  `1018:1167` disables mixing for the session. The component tests that hand over a recording output with only
  `playWave` therefore keep the cutting behaviour they pinned, as a real original configuration.
- One line of `sound-admission.js` changed: it refused a file-name request whose basename has 16 characters or
  more, because the original keeps that name in a fixed slot of the row. The 16-bit program only meets 8.3
  names there. A Pop Box song added in the browser may have a longer name, and with the mixer that refusal
  would have stopped the playpen; the whole basename is now the row's key.

Covered by `tests/oddballz/oddballz-sound-mixer.test.mjs` on a recording audio context: overlap between owners
and within one owner, the drop at the eighth sample, the 26-row limit with its two-second hold, a state with no
free row, loop counts 3 and 500, stop-all, both fallbacks and the loader's statuses; with the tree, the funnel
recordings overlapping. Not run in a browser with a sound device, and not compared by ear.

**Chosen, because `SOSLIBOD.DLL` was not read.**

- Mixing arithmetic and output rate: each sample plays at its file's rate and full level, and the browser's
  audio graph adds them and resamples to the device. The original's output format, its attenuation or clipping
  when sounds add up, and any rounding of rates are unknown, so loud overlaps may differ from the original.
- Loop count: `loop` repeats after the first playing (`loop + 1` in all), read from the program's own end-time
  arithmetic, not from the library.
- Completion callback: run once when the last repeat ends, and also when stop-all silences a sample. Without
  the second, the program's callback count for that row would stay above zero and the row could never be
  released; after 26 such rows every later sound would be dropped.
- Sample handle: the lowest unused number from 0. The program only tests it against -1 and prints it.
- Channel count: the device plays by the count in the file's header and ignores the 1 that `1018:1580` writes
  over that field. Every shipped file is mono, so this only concerns stereo songs added to the Pop Box.
- A sample whose loader length runs past the end of the file is held to the file; one with nothing to play, or
  that the browser refuses to start, is reported as not started (the program's status 5).
- A browser matter with no original counterpart: when the audio context is closed and replaced, or the page is
  hidden, the samples of the old context are silenced and completed in the same way.

**Not established.** Beyond the choices above: the library's own voice limit; the meaning of the sample fields
beyond what the program writes; whether the driver opened on typical machines of the time; the start-up values
of `DS:210a`, `DS:0d92` and `DS:6a74` (taken as 0); the fourth argument (stereo) of the driver open call; what
triggers the unload routine `1018:0e56` ("Sound Sleep Delay"), which is not ported; and the voice test's
character position, which rests on the decompiler's stack layout. No listening comparison with the original
exists.

## Playpen navigation and sound loading

The page requests its build information and loads the playpen independently. The startup test holds back the status response until the first canvas frame appears. A later successful version-record check preserves any warning from loading the creature profiles.

Help → About opens the retail credits from dialog 611. The prepared bundle contains the eight original program string blocks for this dialog. Opening About loads the 111 credit lines in order, including their original indentation. A failed read can be retried by reopening About. Older bundles without these resources omit the command. The hosted Chromium playpen check opens About from Help, compares the displayed credits to the original strings and dismisses the dialog with Escape. The prepared-browser result is pending.

The mounted playpen's one-slot Wave device (the fallback output; see the [original sound model](#original-sound-model-milestone-10)) retains the last successfully played small PCM recording. It compares up to 32 KiB of WAV bytes against a private copy before reusing the decoded samples. Playing the funnel opening once and its busy sound three times uses four playback sources and two decoded buffers. A replacement audio context decodes its own samples. Large tunes bypass the cache.

When a browser closes an audio context before its resume request settles, the next trusted player gesture can activate a replacement. The Web Audio adapter test also checks that completion of the earlier request cannot start a second resume on the replacement. This interaction still needs a device check.

The ordinary TextTips update runs after Quark and before the Shelf popup and toy updates. When a tutorial hint falls on the same tick as a loose Seismo-Ball pickup, the pickup hint appears. A stock test waits for the first tutorial transition, picks up the ball and checks the displayed text against program string `0x233d`. The hint has four repaints pending at pickup and three on the following tick.

The Shelf Quit button returns to the game chooser. Pressing the button and dragging off it cancels. Releasing inside plays the Shelf click and dispatches command 13 once. The browser uses the same navigation and profile-saving lifecycle as the Games link.

Startup reads up to four independent WAV files at once within each shelf toy’s sound group and the shared creature sound library. A five-recording test holds the first transfer open and verifies that the next three start before it finishes. All five retain their catalog order and original recording hashes. The Magnet tests check all thirteen recordings and their source order. An earlier damaged recording is reported even when a later transfer is still pending. The four installed Pop Box tunes also load together. Their original files total 188,060 bytes. A delayed-read test completes them in reverse order and checks that playback order and the first reported file error both follow the original catalog, even while a later transfer remains outstanding. Playback uses the sounds loaded before the playpen opens. Device startup time remains unmeasured.

## Bugs

- [A failed sound start writes past the sound cache](bugs/original/failed-sound-start-writes-past-the-cache.md) (original game): A failed sample start writes the retirement flag past the cache.
- [Egg voices could not play without Shelf recordings](bugs/port/compact-egg-only-whistles.md) (port)
- [The compact Incubator gave no refusal sound](bugs/port/compact-incubator-refusal-sound.md) (port)

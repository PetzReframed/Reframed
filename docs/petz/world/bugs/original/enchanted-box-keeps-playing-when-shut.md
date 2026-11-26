# An Enchanted Box keeps playing its jingle after it is shut or put away

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Enchanted Box has the Music Box's sound-cache defect: its jingle can keep playing after it is shut or put away. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Found while fixing [the Music Box](music-box-keeps-playing-when-shut.md) and then reproduced: the
Enchanted Box has the same defect, for the same reason.

- **Cause:** when it opens, the box starts its looping jingle
  (`Resource\Songz\TYenchbx_jingle.wav`) with owner 0 (`10001ff2` sets the
  loop byte, `10002005` pushes 0, `10002010` calls `XSoundPlay` `48c680`), and
  when it shuts it stops it through `XSoundStopMine` (`10001fa6`). By the cache
  rules described [for the Music Box](music-box-keeps-playing-when-shut.md), a second Enchanted Box, or a box taken from the Case
  after another was put away, replays the first one's cache row and cannot
  stop it.
- **Reproduced before the fix** (browser, worker runtime): with two boxes, the second
  one's jingle came from the first one's row and was still playing after the
  second was shut, after it went into the Case and 22 seconds later; the same
  with one box put away and another taken out.
- **Fix:** the box passes its own mixer as the owner word of its jingle
  ([`web/petz/native-enchanted-box-phases.js`](../../../../../web/petz/native-enchanted-box-phases.js)),
  as the Music Box now does. Nothing else changes.
- **Effect:** every Enchanted Box has its own jingle sound; two open boxes are
  two sounds, and shutting one leaves the other. No effect on pets, saved
  files or other toys.
- **Tests:** `tests/petz/native-enchanted-box-phases.test.mjs` runs three boxes over
  the recovered cache hit and `StopMySounds` and failed before the fix;
  `tests/petz/test_native_enchanted_box_phases.py` pins the original instructions;
  `tests/petz/check_browser_enchanted_box_jingle.py` passes in both runtimes
  ([Enchanted Box jingle](../../../testing/music-box-and-mods.md#enchanted-box-jingle)).
- **Other looping sounds, checked and left as they are** (a bounded search of
  the callers of the two cache paths, `XSoundPlay` by file name and by sound
  index through `+2a4`):
  - the Haunted Box's tune: by file name, owner 0, stopped through
    `XSoundStopMine`, but not looping, so at worst it plays to its end once;
  - the Editor's sound list preview: by file name or from memory, owner 0, not
    looping;
  - the Family Room's and the Kitchen's looping prop sounds and the Kitchen's
    hum (`native-family-room-background-phases.js`, `native-kitchen-prop-phases.js`,
    `native-kitchen-lifecycle.js`): looping, owner 0, but each keeps the
    returned sound handle and stops that sound by its handle, which reaches
    whatever row was played; they are one per room;
  - pets stop their own sounds through `XSoundStopMine` in two states
    (`native-pet-state9.js`, `native-pet-state-tug-ends.js`); their voice
    sounds do not loop.

  The search looked for literal loop arguments; a sound whose loop flag is
  computed was not traced.

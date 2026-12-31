# Egg voices could not play without Shelf recordings

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The playpen can load an egg’s sound table and shared recordings independently of the physical Shelf toys. Previously the Wave loader looked for Shelf or Food cues first. When neither was installed it returned no sound device, although the egg loader had already supplied a table for the Cat to use. Hatch-capable compact playpens with this combination could fail at startup.

The compact playpen can now create its sound device from an egg voice bundle. The pointer double-click at `10c0:28a9` selects whistle slot 139 or 140 through the active creature’s table. The authored replay hatches Alder without the Shelf sound group, whistles using the playpen pointer, and compares each recording sent to the output with the sample for the chosen slot. [Wave loader](../../../../web/oddballz/shelf-sound.js) · [Authored replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded whistle replay passed with both PCM recordings.

Compact games with egg-local tray recordings also skipped registration at `1118:19ee` and the pickup voice at `1158:0608`. Both now use the same egg sound table as the full playpen. During its first tray scan the Cat chooses a newly registered egg’s call from slots 214–219. Taking the egg out by hand requests slot 176 or 177. A second authored replay checks both recordings and reopens the saved profile to verify that registration happens once. [Tray scanning](../../../../web/oddballz/cat-sound.js)

The egg also has a physical sound owner. Its update at `1158:0608` requests ODDSND slot 98 (`PULL1.WAV`) when it leaves the tray and slot 99 (`PUT2.WAV`) when it returns. Compact playpens now load these recordings independently of the funnel sounds and give the egg the same ODDSND owner as a full playpen. The handling replay takes an egg out and puts it back with the pointer, then checks the two PCM recordings in order. [Egg update](../../../../web/oddballz/egg.js)

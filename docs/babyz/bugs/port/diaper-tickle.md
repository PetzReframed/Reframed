# A tickled baby missed a chance to ask for a diaper change

A baby with a dirty diaper could only giggle during a [tickle](../../autonomous-play.md#tickling). The house treated the dirty diaper flag as clear even when the baby needed changing.

In the original, `BabySprite::SetDiaperStatus` sets the byte at `PetzInfo + 0x9545c` for status 1 and clears it for any other status (`0x590b8b–0x590c33`). State 49 checks this byte after the ordinary chance to giggle and the check for a free layer. A draw below 30 on a dirty diaper skips the giggle. Only a touch on balls 70, 66 or 67 then requests a word (`0x5cd390–0x5cd410`). Ball 4 belongs to the same petting region but skips the request.

The state looks up concept 33 in the baby's memory without varying the pronunciation, copies the word into a fresh token and requests it in tone 0 with drama variable 1 (`0x5cd41f–0x5cd4b6`). The request keeps a waiting vocalization. When the voice is free it adjusts the word to the baby's speech stage (`0x43530f–0x43535e`, `0x434a5d`).

[Playback](../../../../web/babyz/entry-playback.mjs) reads the current diaper status and uses the [speech memory](../../../../web/babyz/speech.mjs) even for a word at zero strength. [Generated tests](../../../../tests/babyz/tickling.test.mjs) cover all three balls, two other touches, the 29 and 30 percent draws, a clean or absent diaper, an early speech attempt, a whole word and an occupied voice. The [installation check](../../../../tests/babyz/test_installed_tickling.py) compares the original branches, dictionary arguments and request.

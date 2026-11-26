# A Yellow Flying Disk gift can be lost to a misspelled filename

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original prize lists of the mini-games and the Haunted Mansion's hourly lists name a "Yellow Flying Disc", but the installed file is `Yellow Flying Disk.toy`, so that prize or gift is never made. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified for the bytes and the install; corrected in Reframed.* The Dogz and
Petz MiniGame prize-name lists (`657d30`, `657ee4`) include "Yellow Flying Disc",
but the toy file is `Yellow Flying Disk.toy`. `MiniGame::GivePrize` (`593b70`)
picks a name with `(rand>>2) % count` and hands it to `Host::InitFillToyz`.
In the original, this selection shows prize smoke and counts the win but loads
no toy. A Scarab Crunch win reproduced it in the port before the correction.
The same lists serve other mini-games, including Mr Bonez. The Haunted Mansion
hourly lists have the same typo. Reframed preserves the original lists and
selection probabilities, correcting only the delivered filename.

The Dogz and Petz MiniGame prize lists (`657d30` and `657ee4`) and Haunted
Mansion hourly lists name "Yellow Flying Disc". The installed file is
`Yellow Flying Disk.toy`. `MiniGame::GivePrize` (`593b70`) passes the selected
name to `Host::InitFillToyz`, so this selection records a win and shows smoke
without creating a prize. A Scarab Crunch win reproduced that result in the
port. The Mansion's hourly loader has the same failed lookup.

`web/petz/native-mini-game-prize.js` and `web/petz/native-haunted-mansion-lifecycle.js`
translate that exact selected name to "Yellow Flying Disk" at delivery. The
original tables, borrowed filename bytes, random draws, selection probabilities,
placement and cleanup rules stay unchanged. Other names retain their normal
lookup behavior. Original files and `.pet`, `.dog` and `.cat` layouts are unchanged.

Regression tests in `tests/petz/native-mini-game-prize.test.mjs` and
`tests/petz/native-haunted-mansion-area.test.mjs` fail before the correction and pass
after it. They cover both affected mode lists, unchanged RNG consumption and
table data, original placement, smoke and ownership. The original-byte checks
pin all source lists and the installed filename. The original-resource hourly
sweep builds all 164 entries (54 Catz, 53 Dogz, 57 Petz), checks immediate
minute-1 deletion, and checks retention after ordinary updates move a toy.
This controlled native sweep supplies the minute and selected draw; a naturally
selected Yellow Flying Disk browser win has not been observed after the fix.

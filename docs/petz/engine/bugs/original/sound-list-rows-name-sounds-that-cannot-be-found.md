# Two dog breeds' sound lists name sounds that cannot be found

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Seven rows of the Dachshund's and the Jack Russell's sound lists name a sound that no module and no file holds under
that name, so the original plays nothing for them. This page gives the rows, how the game looks them up, the evidence
and what the port does.

A breed's sound list is the TXT resource its LnZ's `[Sounds]` section names (`\ptzfiles\dog\dh\dhsnd.txt` for the
Dachshund, resource `DHSND`; `JRSND` for the Jack Russell). Each row is a path whose file name is the sound's WAV
resource. In both lists, rows 400 to 405 are written with forward slashes (`dh/sounds/dh_struggle01.wav`, then 03 to
07). Row 669 of the Jack Russell's list has a time typed into its file name
(`sharedsnd\puppy\ps_b5:53 PM 7/23/2002arkhappy05.WAV`).

XSoundPlay (`48c040`) loads a sound through the raw memory loader (XLoad `441ce0`). Its resource search (`442300`)
takes the file name with GetFilenameWOExtension (`490320`), which cuts at the last backslash only (`strrchr` with
`\`). It therefore asks every module for `dh/sounds/dh_struggle01` and for `ps_b5:53 PM 7/23/2002arkhappy05`. No
module holds such a name, and the loader's last try, a file of that path under the game's folder, does not exist in
an installation. The load fails, XSoundPlay reports the missing file and the sound is not played.

The recordings the struggle rows mean exist: `DH_STRUGGLE01` and `DH_STRUGGLE03` to `07` are in the Dachshund's breed
file (`Dachshund.dog`); the Jack Russell's breed file holds none of them. `PS_BARKHAPPY05`, the bark that row 669
means, is in `Dogz 5 Snd.dll`.

Every recording in the Dachshund's breed file is named by a row of its list once a forward slash separates as a
backslash does, and the six struggle recordings are named by these rows alone: the rows mean them.

Reframed correction: GetSoundName (`48c950`) gives a forward slash in a sound's name as a backslash, and row 669's
file name as `ps_barkhappy05` (`nativeCorrectedSoundName`, `web/petz/native-sound-names.js`). It writes the shared
name buffer only for a name it changes, so every other name is read and written as in the original. The Dachshund
then plays its six struggle sounds and the Jack Russell the bark of row 669. The Jack Russell's struggle
rows still find nothing in its own breed file; they play only when another loaded module holds the Dachshund's
recordings. Covered by `tests/petz/native-sound-name-correction.test.mjs` (both kinds of row, a name that is kept as it
is, and nothing changed past an explicit NUL). Verification limits: the corrected sounds were not heard in a browser.

Evidence: a scan of every installed breed's sound list, which derives each row's name as `442300` does and checks it
against the form of a resource name; these seven rows are the only ones that fail. The port's lookup of these names
stopped the game until it answered as the original does:
[A sound name with a slash stopped the game](../port/a-sound-name-with-a-slash-stopped-the-game.md).

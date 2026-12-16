# File Manager rejected Resource sound lists

[File Manager](../../local-files.md#pet-sound-folders) | [Interface bugs](../../README.md#bugs)

Some custom pets refer to a voice under `Resource\Dogz` or `Resource\Catz`.
The importer required a `ptzfiles` header and backslashes throughout. A bad
header, an invalid path and a size limit all gave the same message.

The [sound reader](../../../../web/petz/browser-pet-sounds.js) matches the
two layouts by species, folder and list name. It normalizes separators in
the playback copy. Blank lines between actions and paths that leave the
folder are rejected with a line number. Skipping a row would change every
action after it.

[Import and playback tests](../../../../tests/petz/browser-pet-sounds.test.mjs)
cover nested recordings, both species, mixed separators and reloading a list.
A [File Manager check](../../../../tests/petz/browser-local-files-hex.test.mjs)
checks the name and line number shown for a bad path.

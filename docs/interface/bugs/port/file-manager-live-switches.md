# Disabled pets remained in the running game

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Unticking a folder saved its checkboxes while the running game still used
its startup list. The directory monitor could add pets, but leaving a file
out of its scan did not remove an existing roster entry.

[File Manager](../../../../web/petz/browser-local-files-panel.js) sends the
new selection to the running game before saving it. The
[pet file handler](../../../../web/petz/browser-local-files-pets.js) matches
the filename and saved identity, puts active pets away and removes their
roster references without deleting or moving their saves. Re-enabling a
folder restores the pets to the Case through a directory scan. The scan
and subsequent saves use the current selection.

To check, put two pets in a folder, take both out and untick the folder.
Both should leave the room and Pick a Pet. Tick the folder again and take
either pet out without restarting. Repeat with one pet individually
disabled. That pet should stay disabled when the folder returns.

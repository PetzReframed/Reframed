# File > Import From

[Documentation](../../README.md) | [Interface](README.md)

File > Import From is the original's import of pets from earlier Petz games, which the port runs from the Local Files window shared across the games ([File > File Manager](../../interface/local-files.md)). This page describes the command and the port of ImportAnyPetz.

**The submenu is in Local Files.** The original's Import From (Dogz 1.0...,
Catz 1.0..., Petz II..., Petz 3...) and the port's Petz 4... and Petz 5... rows
are run from [File > File Manager](../../interface/local-files.md#file--file-manager)' Petz folder: a pet file
uploaded there goes to the import of the game its bytes name, with the file
already chosen. The File menu therefore shows Import From only where Local Files cannot
be opened: the page gives no window, or a deployment hides or disables Local Files
(`menu.file.local_files`, `command.61403`), the rule
[Select Skinz...](menus.md#file--select-skinz) follows. The original menu graph and
command numbers are unchanged, and a deployment's restriction of a row
(`menu.file.import_from.<row>`, its command, `toolbar.import_pet` for Petz 5)
holds in the Petz folder too.

A file picked or added there becomes `C:\Uploads\<name>`, kept in this browser (see
[uploaded files](file-storage.md#uploaded-files)); the game converts the pet and stores it as a Petz 5 file in
Adopted Petz right away, so it is available at once and after reloading.

**Petz II... / Petz 3...** (ImportAnyPetz `4c4ed0`). With a pet in the scene
(including the Adoption Center's sample pet) the game says "Put Petz Away".
Otherwise it may first ask the owner's name (dialog 189, when it is empty or
"unknown"), then dialog 168: Auto Search, Manual Search, Cancel or Help. Manual
Search opens the page's **Open** file picker (`.pet`); Cancel imports nothing.
Petz II asks the pet's sex (dialog 171); Petz 3 asks to confirm (dialog 192).
Petz 4... is the Petz 3 import without dialog 168 (the same file format) and
names Petz 4 in its texts. A "Please wait" window shows while the rescan adds the
pet to the Case. In the browser Auto Search has no disks to search and ends with
"Nothing Found". **Dogz 1.0... / Catz 1.0...** read a Dogz 1.0 dog's `dogz.ini`
and `saved.lnz` (the page's picker takes the three files of its folder, with
`Dogz.exe`) and a Catz 1.0 cat's INI, ask the pet's sex (dialog 171) and say
"Petz Imported". When the Petz folder hands over a file it has already read, the
row runs without dialog 168, straight to its file question, which the page answers
with that file; the rest is the same.

## The port of ImportAnyPetz

`native-import-any-petz.js` ports the Petz II and Petz 3 arms of 4046b0
(`404b4b`/`404c05`), ImportAnyPetz `4c4ed0`, its FindFiles subclass 5b6fcc
(FoundFileProgress `4c3270`, FoundAFile `4c32e0`), the importers `4c46e0`
(CheckForValidV2Pet `4da2e0`, dialog 171, sex mark 0x400/0x800 in LoadInfo
+314, header checksum `4d8030` over 800 bytes) and `4c4b70` (`4da600`: 0xacb0002
LoadInfo and PetzInfo checksums, then FindLoadInfo by exact name; dialog 192;
CopyFileA(..,1)), dialogs 168/169/178/189/192 and DoGetUserNameIfNeededDialog
`411190`. Taken names continue as `%s%d.pet` from 1; other file errors are
error 0x12. A counted import shows dialog 178, runs UpdateAdoptedPets `41c510`
on "\Adopted Petz" (which converts and saves), clears DlgGlobals +168, marks
the monitor (+15) and removes the 0x862 notice. The intermediate Petz 3/Petz II
file lives only in the session file system until that SaveAll.
GetOpenFileNameA is an `open-file` task intent (page file picker,
`C:\Uploads\<name>`, current directory changed as without OFN_NOCHANGEDIR).
Auto Search has no listable drive in the browser and ends with "Nothing Found".
Dogz 1.0/Catz 1.0 (`4c4160`/`4c3790`, INI reading, `4c3a40`/`4c5ea0` creation,
GetPrivateProfileStringA) are `native-import-legacy-petz.js`. Port addition: the
arms are run from File > File Manager' Petz folder (the File menu shows Import From
only where that window cannot be opened). For a file it has already read there
(`web/petz/browser-local-pet-files.js`: a strict whole-file reader per format) the page
sends the row's own WM_COMMAND with `world.nativeImportFileChosen()` true: the
import then runs forced, as the Petz 4 row does, straight to Manual Search, and
`resolveOpenFile` answers its file question with that file, kept as a picked file
is (`C:\Uploads`); everything after is the arm's own. Original quirks kept: "Nothing
Found" asks "Would you like to try searching yourself?" with only an OK button;
`4da600` looks up the breed even for an invalid file, so an unreadable file with
an unknown breed reports "missing breed file"; `4c46e0` leaves the source file
open on its read-error paths; Petz 4-only textures are silently ignored.
Application UI bundle v16 adds dialogs 168, 169, 171, 178, 189 and 192.

## Bugs

- [Import From > Petz II crashes when a file cannot be opened](bugs/original/import-from-petz-ii-crashes-on-a-file-it-cannot-open.md) (original game): The Petz II importer reads through a null file when a file cannot be opened.

# Choosing a playscene in the Editor loses its flying sprites' pictures

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

When a playscene is chosen in the original Editor's list, the copies of its flying sprites' pictures are read and never freed. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A saved playscene file carries a copy of every picture of a flying sprite. When
a playscene is chosen in the Editor's list, the Editor reads that file with
flag 1 (`1000fc80` pushes 1 for `100101a0`). For each copy the path reader
allocates an XMemory (`PetzNew(0x20)` at `100061d5`) and fills it
(`XMemory::StreamIn`, `1000620c`). Entering the playscene from Go To (flag 0)
appends the pointer to the path's +3cd8, and the path's destructor deletes it.
With flag 1 the branch at `10006218` skips the append and the loop continues at
`10006262` without a delete: every choice of such a playscene loses 32 bytes
and the picture's bytes for each picture. This is established by reading the
original instructions, not by running the original game.

`web/petz/native-editor-objects.js` deletes the copy through the XMemory's own +0
(`10006300`) when the flag is set, as the path's destructor deletes the kept
ones. Nothing else changes: the Editor never used these copies, and saved
files, pets and gameplay are unaffected.

`tests/petz/native-editor-objects.test.mjs` reads a path row with two embedded
pictures with flag 1 and finds no allocation left beyond the path itself;
`tests/petz/test_native_custom_scene_area.py` pins the allocation, the skipped
append and the caller's flag. The
[missing pictures check](../../../testing/playscene-editor.md#the-editor-opens-a-playscene-whose-pictures-are-missing)
chooses a playscene with a flying sprite and closes the game with zero owners
on both runtimes.

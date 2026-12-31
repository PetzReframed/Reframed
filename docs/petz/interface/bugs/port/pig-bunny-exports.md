# Pig and bunny exports for the original games

A pig or bunny downloaded for Petz 5 could ask for a missing breed file. Petz 5 ZIP exports skipped the pet, and Petz 4 exports refused its breed.

## Cause

Reframed mounts the stock breeds under `Pigz` and `Bunnyz` when those animals are adoptable. The saved pet records that location. The original games keep the same breeds under `Dogz` and `Catz`.

## Fix

[The export writer](../../../../../web/petz/browser-export-target.js) uses the [species table](../../../../../web/petz/species.js) to restore the original path in a copy of the pet. It clears the old field, writes the new path and updates the header checksum. Petz 4 checks the breed against its own list after this conversion. Each original game supplies its own breed files.

The [AI Asset Editor](../../../../../desktop/src/editor-target.js) uses the same path conversion. The [editor test](../../../../../desktop/tests/editor-target.test.mjs) compares the exported bytes with File Manager for each target, including paths with forward slashes.

The [Petz 4](../../../../../tests/petz/browser-export-target.test.mjs) and [Petz 5](../../../../../tests/petz/browser-files-for-petz5.test.mjs) tests compare individual downloads with the corresponding ZIP entries and check that the saved copies stay unchanged. These checks cover file contents. They do not run either original game.

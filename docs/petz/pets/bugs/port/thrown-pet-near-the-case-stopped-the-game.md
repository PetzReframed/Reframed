# A thrown pet with the Case in its room stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet reaching state 65 (thrown) with the Case in its room stopped the game, because the port's Case z-sort did not route the pet's `+21c`. This page gives the failure, its cause, the fix and its test.

An earlier `native-pet-case-z-sort.js` did not route this
slot, so any pet reaching state 65 with the Case in its room stopped the game
with "Native pet case z-sort requires invokeNativePetCaseVirtual" (a female cat in the Family Room shortly after discipline
with the Water Bottle). The module answers `+21c` for the Pet and breed
tables, as the holder query already did. Every other Pet and Case slot the
routine calls was already routed. The breed tables are taken to keep the
inherited body (the Persian module imports `GetGrabbing`); their slot bytes
were not read for this fix.
`tests/petz/native-pet-case-z-sort-state65.test.mjs` runs the routine without
a dispatch override for a held and a free state-65 pet on each executable
table. It is a module-level check with a constructed scene, not a played
spray in the Family Room, and it had not been run when this was written.

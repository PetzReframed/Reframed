# A biorhythm event in the Adoption Center stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet on display in the Adoption Center could stop the game when its biorhythm countdown pushed event 51, because the port had no route for `+790` there. This page gives the failure, its cause, the fix, the audit that found no other unrouted slot and its tests.

A page error "Native biorhythms requires invokeNativeBiorhythmVirtual" stopped
the game in the Adoption Center during the Editor save check, after the page
reload. `PetSprite::HandleBiorhythms` (`51e410`) calls `+790` PushEvent
(`4ffd90`) when its 200-update countdown expires, no active goal has flag 17,
Shell `+274` is 0 and `percentChance(5)` passes: `+790(51, Empty, cursor)` at
`51e800`. Shell `+274` is the area mode from area `+54`, and only the Adoption
Center returns 0, so any adoption pet on display can reach it. The port had no
route for `+790` there. The biorhythm router now sends `+790` for Pet, Cat, Dog
and breed tables to the PushEvent port. An audit of every slot `51e410` calls,
with Pet, Cat, Dog and all 32 breed tables resolved from the original files,
found one body per slot on all of them and no other unrouted slot. Tests:
`tests/petz/native-pet-biorhythm-update.test.mjs`,
`tests/petz/test_native_pet_biorhythm_update.py`.

Two older fixtures in `tests/petz/native-scene-candidate-query.test.mjs` and
`tests/petz/native-world-scene-changes.test.mjs` failed with "Native Family Room toy
requires verified original module". They built every Family Room inventory row
through `nativeFamilyRoomToyTables`; the four other picture frames and
`Toyz/Surprise.toy` were added later and are built by `nativePictureFrameTables`
and `nativeSurpriseTables`. The fixtures now take their roots from those
builders and the shared `familyToyRoots` helper (162 original-module roots).

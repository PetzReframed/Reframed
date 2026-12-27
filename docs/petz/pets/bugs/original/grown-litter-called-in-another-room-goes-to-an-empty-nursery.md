# A grown litter called in another room goes to an empty Nursery

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When a parent whose young have reached independence is called out in another room, the original game still switches to the Nursery and puts every pet away, leaving the player in an empty Nursery with the Growing Up message. This page gives the evidence in the original program, the port's correction and the checks that verify it.

## Original defect

Each launch on a new calendar day ages every registered pet, including dependent young stored inside a parent's file (`LoadAdoptedPets` `4d93d0`, `4d982f..4d9ae2`). Once a dependent child reaches `GetJuvenileAge` (`4db210`, 12), the next restoration of its parent (`4d1590`) detaches the child from the parent's slots, clears its dependent flag (`+5bbb2`) and posts notice `0x864` for the Growing Up dialog (`411770`).

When the player calls that parent out in another room, the lifecycle step `4d1270` runs at the start of `PetSprite::RunUpdate` (`4d2d90`):

- **The Nursery request runs before restoration:** `4d1334..4d1379` test the first child slot (`+5bc10`) and phase `+4bd0 != 2`. Before `4d1590` has inspected any child's age, `4d1355..4d1374` check whether the current Area is `"Nursery"`, clear Shell `+19` and call `Oberon::SetArea("Nursery")` (`4ceb10`). Only at `4d137b` does `4d1270` call `4d1590`.
- **Restoration removes only the parent:** for each child at or above age 12 (`4d1841..4d1853`), `4d1590` detaches the parent's child reference, clears `+5bbb2` (`4d18e5`) and calls Pet `+6c(1)` on the parent (`4d191a..4d1923`), leaving the newly loaded child sprite in the current Area.
- **The Nursery entry puts everyone else away:** on the next frame, `Oberon::RunTransitions` (`4cd940`) enters the queued Nursery, whose `MovePetz` (`Nursery.env` `100023ff..1000241c`) calls Pet `+6c(1)` on every pet that lacks both `+5bc10` and `+5bbb2`. That retires and saves the newly independent young, puts away any other pet that was out in the room, and leaves the player in an empty Nursery.

In the port, where [indoor home rooms allow families](../../../world/scene-travel.md#scene-travel-go-to) and Pick a Pet in the Nursery lists only parents that still keep a litter, calling the parent in an outdoor or travel room jumped to an empty Nursery whose Pick a Pet listed neither the parent nor the grown young. Calling the parent in a room that allows young pets skipped the Nursery entry instead, leaving the detached child sprites unsaved and unable to be picked from the Case.

## Fix

- [The pet lifecycle](../../../../../web/petz/native-pet-lifecycle.js) now runs saved-child restoration (`4d1590`) before deciding whether to request the Nursery. It requests the Nursery only when a child slot remains occupied, the parent has not been marked for removal (`+1c8`), and the current Area is neither the Nursery nor a room that allows young pets.
- [Saved-child restoration](../../../../../web/petz/native-pet-child-restoration.js) now gives each detached juvenile child sprite Pet `+6c(1)` alongside the parent. `resolveWorldSceneChanges` (`4ce070`) retires both into the Case and writes each newly independent pet's own file (`4d0220`) without leaving the current room or disturbing other pets that are out.

Saved `.pet`, `.dog` and `.cat` files keep their layout.

## Checks

- `tests/petz/native-pet-lifecycle.test.mjs` covers both room classes when dependent young remain, verifies that no Nursery transition is requested in any room when restoration detaches the children or marks the parent for removal, and runs a composed shared-heap Back Yard restoration of two age-12 offspring beside a bystander pet.
- `tests/petz/native-pet-child-restoration.test.mjs` verifies that mature offspring receive Pet `+6c(1)` with the parent while dependent young do not, including in a mixed-age split litter.
- Browser gameplay acceptance for calling a parent with grown offspring in another room has not been run on this machine.

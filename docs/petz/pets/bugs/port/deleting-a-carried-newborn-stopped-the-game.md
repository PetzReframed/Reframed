# Deleting a newborn its mother carried stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Deleting a newborn that its mother carried stopped the game. A pet in its destructor holds PetSprite's own root
table, and the port sent its calls to its breed module, which accepts only the breed's table. This page gives the
failure, its cause, the fix and what checks it.

## Failure

The natural mating observation of the cat pair (`tests/petz/native-pet-natural-mating-original.test.mjs`)
conceived, its mother gave birth to one kitten, and the family was saved. The next world restores that family, runs
it for 20 updates and deletes the kitten. That stopped with "Native shared world routing requires live canonical breed
root table." A first change gave such a pet its breed module back. The same deletion then stopped in the breed module
itself: "Native breed dispatch requires actor with this module-owned root vtable." The full stack of that run:

1. The kitten's deletion: PetSprite's destructor (`native-pet-destruction.js`, `deletePetTask`, `destroyTask`).
2. The mother's deletion from its prelude, down to her ~AlpoSprite (`native-character-destruction.js`,
   `native-alpo-destruction.js`).
3. Pet `+6c` for the kitten (`native-actor-removal.js`), its area exit (Pet `+918`, `native-pet-area-exit.js`) and its
   script stack reset (Pet `+84`, `native-stack-reset.js`).
4. The routing's `resetStackFudger` (`native-shared-world-routing.js`) and the breed dispatch's receiver check
   (`native-breed-dispatch.js`).

## Cause

- PetSprite's destructor (`4d0220`, `native-pet-destruction.js`) first stores its own root table (`0x5b7e28`) in
  the pet, as the original's destructors do, and then runs its prelude. For a newborn (`+3b68` set, `+4902` naming
  its mother) the prelude deletes the mother first.
- The mother's ~AlpoSprite (`4a6bf0`, `native-alpo-destruction.js`) gives each sprite in her Host Pet `+6c` (1).
  A newborn she carries is in her Host, so the newborn being deleted gets `+6c`, whose area exit (`57e600`) resets
  its script stack.
- In the original these calls on the half-destroyed newborn go through PetSprite's own table, so they reach
  PetSprite's, CatSprite's or DogSprite's own bodies in the executable, not the breed module's. The script stack,
  stored action, frame and fudger bodies are those executable bodies for every breed.
- The port's shared world routing (`web/petz/native-shared-world-routing.js`) instead sent the pet's calls to a breed
  module, chosen by the pet's live root table. PetSprite's table is no breed's, and a breed module's bodies accept only
  their own breed's table.

After the birth the family had run 200 updates before its deletion, which passed; whether the kitten was carried then
was not recorded.

## Fix

A pet holding PetSprite's, CatSprite's or DogSprite's root table (`0x5b7e28`, `0x5b88c0`, `0x5b92d8`), which only a
destructor stores, takes the shared bodies the way a canonical non-pet does:

- The routing sends such a pet's shared calls to the shared bodies. They are the executable's script stack, stored
  action, frame and fudger code (`resetStackFudger`, `queueStackWords` and the others).
- The breed dispatch runs its shared bodies for such a pet without the breed's receiver check
  (`native-breed-dispatch.js`).

No breed body runs for such a pet; a breed service still asks for a breed root table and stops if it does not get one.

## Checks

- `tests/petz/native-shared-world-routing.test.mjs`, "a pet holding a Pet, Cat or Dog root table in its destructor
  takes the shared bodies and no breed body" (needs `PETZ_GAME_DIR`). Not run yet.
- `tests/petz/native-breed-dispatch.test.mjs`, "a pet in its destructor runs the shared bodies but no breed body"
  (needs `PETZ_GAME_DIR`). Not run yet.
- The natural mating observation of the cats through the restored family. Not run yet with this fix.

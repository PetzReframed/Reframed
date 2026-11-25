# A toy asked whether it is a cat stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A cat's fight filter asks the request's second target whether it is a cat, and the port answered only the utility sprites, the cursor and the Mouse, so any toy, scene prop or garment as that target stopped the game. It was reported from play twice; this page gives the cause, the fix, its tests and its limits.

A reported game stop, received twice (once in the Family Room, once in the
Back Yard): the game stopped with "Native goal candidate
filters requires invokeUnknownNativeGoalCandidateOwnerVirtual (slot0x14,
Toyz/Auto-Rolling Ball.toy:rva0x4530)".

- It is the same question as
  [the Mouse's](a-mouse-asked-whether-it-is-a-cat-stopped-the-game.md). GoalCatFight::Filter (`5386b0`)
  asks the request's second target for `+14`, and that target is whatever
  AlpoSprite the request carries: here an Auto-Rolling Ball (Sprite_Ball_A1,
  AlpoSprite table rva `4530`).
- `+14` and `+18` are XSprite::GetIsCatz and GetIsDogz, both `4b2670`
  (`xor al,al; ret`, exports 4539 and 4550). Of the 612 AlpoSprite classes in
  `web/petz/native-alpo-sprite-tables.js`, 577 keep that body in both slots: 113
  of the 116 in Petz 5.exe and all 464 in the Area (82), Toyz (195) and Clothes
  (187) modules, which import it by ordinal. The other 35 are PetSprite
  (`5b7e28`, no body in either slot), CatSprite (`5b88c0`), DogSprite
  (`5b92d8`) and the 32 Catz and Dogz breed classes: 30 import
  CatSprite's or DogSprite's pair, the Bunny and the Pig have their own.
- `web/petz/native-goal-candidate-filters.js` answers 0 for both slots of
  every table in that inventory outside those 35, which keep their existing
  routes. Before, only the utility sprites, the Cursor's `+14` and the Mouse
  were answered, so any toy, scene prop or garment as a cat's second target
  stopped the game. The Cursor and the Mouse stay on their identity routes: an
  object that only carries their table address is still stopped.
- `+14` is the only slot `5386b0` asks of the second target. The other social
  filters in the module (`551400`, `549c00`, `543020` and the rest) call only
  the pet they cast the owner to, then its `+810`.

Evidence: `tests/petz/native-goal-candidate-filters.test.mjs` (a cat's fight
filter run with a constructed Auto-Rolling Ball as second target returns 0 and
writes nothing; another slot, the toy's Host table and an unbound breed table
still stop at the boundary) and `tests/petz/test_native_alpo_sprite_tables.py`
(`test_only_pets_answer_is_cat_or_is_dog`: both slots of all 612 classes).

Limits: the failure was not reproduced on the page or in a Node
run. The chase filter (`web/petz/native-goal-chase-filter.js`) has its own
owner routing and answers `+14`/`+18` only for pets; whether one of its paths
asks a non-pet sprite those slots was not examined.

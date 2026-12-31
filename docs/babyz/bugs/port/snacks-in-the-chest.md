# Take snacks to another room

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [Kitchen](../../kitchen.md) offered a Cracker Box and Cookie Jar, but the chest accepted neither. Adding their pictures alone would leave each new snack in the Kitchen.

Both use `Sprite_TBox`, which makes the container caseable at `0x6a9fed`. A loose treat uses `Sprite_Trea` instead. Only the two containers get [chest pictures](../../../../tools/babyz/chest.py). A new [snack](../../../../web/babyz/intercom.mjs) follows its container to the active room. Its sounds and browser storage still belong to the Kitchen.

[Room tests](../../../../tests/babyz/room-toys.test.mjs) take and return both snacks, including after a reload. [Original resource checks](../../../../tests/babyz/test_installed_chest.py) cover the case flag and away pictures. The house still keeps loose snacks across reloads even though the original clears the treat's save flag at `0x6a9ef4`.

# Changing layouts hid moved toys

Move the Family Room Train into the Toy Chest, then open a house prepared with `--smaller-layout` using the same browser storage. Its slot used to look empty. The smaller Family Room normally starts without a Train, so the house had no toy to put in the saved slot. The same problem could leave a moved pillow hidden in the Attic as the closet's model.

The original calls `RealFillOnce` when a room gets its [first fill](../../rooms.md#first-fill) (`Host::InitFillOnce`, VA `0x5e3597`). It loads stored sprites separately (`Host::load_contained_sprites`, VA `0x5e5276`). The browser keeps moved toys by room and ID. Both prepared layouts share those keys and use the same room dimensions.

The [room preparer](../../../../tools/babyz/room_browser.py), [Kitchen](../../../../tools/babyz/kitchen_browser.py) and [Nursery](../../../../tools/babyz/nursery_browser.py) keep the missing toys hidden in the smaller house. Each room reuses its own closet models. The [toy controls](../../../../web/babyz/intercom.mjs) show a saved toy before restoring its destination or slot. A toy returned to a closet stays put away even if it has an old rectangle. Taking another copy from the closet gives it its own ID.

The [Kitchen magnets](../../kitchen.md#moving-the-magnets) use their own attachment records. The smaller house prepares the five [letter drawings](../../../../tools/babyz/kitchen_preview.py) hidden. A letter with a saved rectangle and a valid attachment flag can reappear on the floor or follow the appropriate door. The other letters stay out of the door's show and hide lists.

## Checks

The [room tests](../../../../tests/babyz/test_room_toys.py) prepare a smaller Family Room with hidden models and verify that an imported empty room takes precedence. The [travel tests](../../../../tests/babyz/room-toys.test.mjs) exercise the saved floor position, another room, a Frog slot, an invalid placement and a separate closet copy. The [installation comparison](../../../../tests/babyz/test_installed_room_scenes.py) covers the differences between the two layouts across the seven rooms, including the 14 ordinary toys omitted by the smaller first fill.

The [Kitchen test](../../../../tests/babyz/test_kitchen_magnets.py) checks all five letter models and an imported empty room. The [door tests](../../../../tests/babyz/kitchen-magnets.test.mjs) restore one B on the freezer and the other on the floor. They also open and close both doors with missing or invalid records.

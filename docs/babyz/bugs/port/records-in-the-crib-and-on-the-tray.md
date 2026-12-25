# Records fell through the crib and high chair trays

A disc brought from the Family Room fell to the floor when released over the Nursery crib or a high chair. The [record controls](../../../../web/babyz/records.mjs) handled the player, chest and cabinets but skipped these two places.

`Sprite_Record_X1::RunClicks` calls the shared hand routine at `0x63bed8`. The disc sets `GetBaskable` at `0x63adaf` and the player clears it at `0x638cea`. The [crib](../../nursery.md#toys-in-the-crib) and [high chairs](../../kitchen.md#high-chairs) check that flag at `0x6710aa` and `0x62cfc8`. A gentle release now checks the centre of the held disc. A full crib or occupied nearest tray place leaves the disc loose.

The saved position keeps the resting frame's coordinates and the disc's place in the crib or on the tray. A missing or occupied place on reload leaves the disc at those coordinates in the room. The [record tests](../../../../tests/babyz/records.test.mjs) cover travel, cancellation, tray motion and a backup. The [installation checks](../../../../tests/babyz/test_installed_media.py) compare the hand call, flags, size and tray response with the executable.

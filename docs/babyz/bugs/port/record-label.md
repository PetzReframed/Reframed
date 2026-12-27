# The record cabinet did not show the song in the banner

An available record had a browser tooltip. The [house banner](../../travel.md) named the song briefly on pickup and could lose it while the hand still held the record.

[Records](../../../../web/babyz/records.mjs) now checks whether the slot under the pointer can give out that song. Scrolling or refilling a slot can change its name while the mouse stays still. The [banner](../../../../web/babyz/house-travel.mjs) keeps the name until 28 updates after leaving the slot or releasing the disc. The buttons on the bar can still show their own labels.

The original cabinet checks each slot at VA `0x675aaa`. A record's update asks `GetGrabbed` at `0x63b3e5` and excludes a mounted disc. Both paths set a duration of 28 and reset the banner timer at `0x675ca8` and `0x63af99`. The [record tests](../../../../tests/babyz/records.test.mjs) cover available slots, moving the catalogue and dropping a disc. The [bar tests](../../../../tests/babyz/house-travel.test.mjs) check priority and timeout.

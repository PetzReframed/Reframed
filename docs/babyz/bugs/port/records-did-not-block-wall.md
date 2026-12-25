# A clock or picture could hang through a record

A [Cuckoo Clock](../../toys.md#the-cuckoo-clock) could hang over a disc on the second ledge of the Family Room. The [record controls](../../../../web/babyz/records.mjs) did not answer the [wall check](../../../../web/babyz/intercom.mjs), so the clock and picture frames missed both loose discs and the Record Player.

`Sprite_Cloc::RunClicksDropped` at `0x697b97` and `Sprite_Pict::RunClicksDropped` at `0x6a2e12` ask for the room's direct sprites. The list uses flags zero in `Host::GetHostList` at `0x5e3a9f`. A loose disc and the player each count. The needle and a mounted disc belong to the player. The wall check now includes the music toys in the room of the drop and ignores those inside containers.

In the larger Family Room, a record released still at (817, 234) can settle with its top at 254. The clock held at (802, 203) ends at 255. It covers one row of the disc and falls. Move the hand one pixel higher and the edges can meet, provided the rest of the wall is clear. The picture frame adds seven rows below its drawn rectangle before testing.

The [clock checks](../../../../tests/babyz/test_installed_cuckoo_clock.py) compare the original release routine and the ledge, wall and filmstrip bounds. The [record tests](../../../../tests/babyz/records.test.mjs) release a clock against a disc on a ledge and the player. They also cover a packed player and copies of the same song in different rooms.

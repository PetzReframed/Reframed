# The Record Player was fixed in the background

The Family Room let the hand pick up a record, but the player's body was part of the room image. The record, needle and drop area all used its starting position.

[Room preparation](../../../../tools/babyz/record_player.py) now removes the entire player from the background on pages with songs. It converts the original body and needle frames into the records layer. The [record controls](../../../../web/babyz/records.mjs) move both attachments with the player through every change of frame and position. Picking up a playing record player keeps the music going. Lifting the disc stops it.

Putting the player into the [Toy Chest](../../rooms.md#the-travelling-toy-chest) also stops the music. A mounted record travels in the same slot. In another room the same controls work at the player's new position. Loose records can travel in their own slots.

The [converter checks](../../../../tests/babyz/test_record_player.py) cover the original background position. The [interaction checks](../../../../tests/babyz/records.test.mjs) follow the disc, needle and music events through pickup, a cancelled drag and a fall. They also check chest transfers and backups made during a pickup or while a toy is falling. The [original controls](../../songs.md#the-record-player) explain the grip and drop target.

# A record in another room kept its slot empty

Leaving a disc in the Nursery used to keep its song out of the Family Room cabinet. The page had a single movable record for each song.

The [cabinet](../../songs.md#the-records-and-the-cabinet) checks the current room and its contents when it draws a slot or handles a press. A disc packed in the travelling chest still counts, even on a packed player. A disc unpacked elsewhere frees the slot.

The [record controls](../../../../web/babyz/records.mjs) share each song's colour and audio across independent discs. The page allows up to 512 extra discs across the song table to bound the extra drawing elements a backup can create. The [travel tests](../../../../tests/babyz/records.test.mjs) cover a loaded player left in another room, a second disc in the chest, bringing two copies together, restoring a backup and cleaning up one room.

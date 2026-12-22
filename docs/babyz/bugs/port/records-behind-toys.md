# Records disappeared behind toys while being dragged

A record taken from the Family Room cabinet passed behind the Toy Chest on its way to a slot. The player, its needle and every record shared the cabinet's drawing. Where loose records overlapped, a press could pick up the wrong song.

Both the player and a loose disc inherit `AlpoSprite::GetLevitateRect` and `SetGrabbing` (VA `0x4103b0`, `0x642b58`). The hand adds 10,000 to the held sprite's depth. `Sprite_Record_Player_X1::Draw` draws the body, then its mounted record and finally the needle (`0x63a52c`, `0x63a5bc`, `0x63a6b4`).

The [record controls](../../../../web/babyz/records.mjs) now give the player and each loose record a place in the [room's drawing order](../../rooms.md#the-draw-order-on-the-pages). Mounting a record moves it into the player's drawing. The cabinet keeps its own slots and the shared pictures. A press reaches the frontmost record, player or baby.

The [record tests](../../../../tests/babyz/records.test.mjs) follow two overlapping records through pickup, mounting and a cancelled lift. The [drawing tests](../../../../tests/babyz/draw-order.test.mjs) cover a disc over the chest and the [playback tests](../../../../tests/babyz/nursery-entry-playback.test.mjs) cover a press over a baby. The [installation comparison](../../../../tests/babyz/test_installed_media.py) checks the original drawing calls and inherited methods.

# Clean Up Toyz left the Record Player in another room

Take the Record Player to another room in the Toy Chest, set it down and play a record. **Options → Clean Up Toyz…** put away loose records but left the player running. It could stay out of reach after a reload.

The original `Sprite_Case::CleanUpPlaypen` checks for the Family Room before it exempts the Record Player (`0x683765–0x68379b`). Elsewhere a loose player passes the same checks as a loose record. The mounted disc belongs to the player's own Host (`0x639a12`). When the game removes the Host, it marks its contents for removal too (`0x5e31c0`). If the Family Room has no player, `InitTempAlpo` creates one at the layout's starting point (`Family Room.env` RVA `0x2533–0x263e`).

[The browser](../../../../web/babyz/records.mjs) stops the visiting player, puts away its disc and reuses the empty player at that starting point. A player in the chest or a Kitchen cabinet stays packed. Another copy of the same song in a different room stays where it was.

[The installation checks](../../../../tests/babyz/test_installed_chest.py) compare the room exception, toy methods and both starting positions. [The record tests](../../../../tests/babyz/records.test.mjs) cover a cancelled pickup, a fall, duplicate discs, reloading and uninterrupted playback in the Family Room.

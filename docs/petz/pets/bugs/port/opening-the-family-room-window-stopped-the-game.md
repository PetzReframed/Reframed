# Opening the Family Room window with a pet out stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Opening the Family Room window with a pet out stopped the game, because the port's pet event dispatch answered the window's `+268` (GetLove) only for a few classes. This page gives the failure and its cause; the route that answers every class is described in [Event 17 from scenery and props](../../cursor-goals.md#event-17-from-scenery-and-props).

**Fixed.** Opening the Family Room
window (Sprite_WinF, `Family Room.env` table rva `6d80`) with a pet out stopped
the game at `invokeUnknownNativePetEventDispatchVirtual`.

`child()` in `native-pet-event-dispatch.js` answered `+268` only
for the Music Box, the pets, the Kitchen props and the Kitchen cabinet.

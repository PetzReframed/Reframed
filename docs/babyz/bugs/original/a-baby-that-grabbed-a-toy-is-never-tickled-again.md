# A baby that grabbed a toy is never tickled again

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Three things the baby does set a byte that stops a tickle from starting, and by the original's code nothing clears the byte until the baby is made again. A baby that has once closed its hand on an offered toy, bitten a treat from the player's hand or been helped to stand no longer giggles under the Rag, the Towel, the Blue Brush, the Watering Can's water or the hand for the rest of the session. This page gives what the code does, its evidence and what the port does.

**Defect.** `BabySprite::HandleTickling` (VA `0x55b5e3`) starts a tickle only while the baby's byte `0x51e5` is clear (read at `0x55b723`, [tickling](../../autonomous-play.md#tickling)). The reach's state 40 sets the byte when the baby's hand closes on the toy (`0x55ec98`), `BabySprite::PossiblyChompDownOnFood` sets it when the baby bites food from the hand (`0x5a04c7`), and `BabySprite::HandleBeingHelpedToStand` sets it (`0x59df37`). `InitBabySprite` clears it (`0x583df3`). `Babyz.exe` holds the byte's displacement nowhere else, so no other instruction clears it by its own address.

**Effect.** By this reading the byte is meant to keep a tickle from starting while the baby's hand or mouth is busy with what the player holds, and the store that should clear it afterwards is missing. A fresh baby fumbles every toy it reaches for ([the offer test](../../toys.md#the-offer-test)), and the fumble sets the byte too, so the first toy the baby reaches for ends its tickling.

**Port.** The pages follow it. [Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the byte with the baby from room to room, sets it at the reach's grab and at a bite from the hand, and clears it when the page is loaded or the entry plays again. The page has no help to stand. The project keeps the defect because no store shows where the original meant to clear the byte, so a fix would be a guess at the intended moment.

**Check.** With `BABYZ_GAME_DIR` set, the [tickling comparison](../../../../tests/babyz/test_installed_tickling.py) checks the read, the three stores of 1 and the store of 0, and that the file holds the displacement in no other place. Run it with `python -m unittest tests.babyz.test_installed_tickling`. [`tickling.test.mjs`](../../../../tests/babyz/tickling.test.mjs) checks that a baby whose reach closed on a toy is not tickled by a Rag afterwards. Run it with `node --test tests/babyz/tickling.test.mjs`.

**Limits.** The search covered the four bytes of the displacement `0x51e5` in `Babyz.exe`, so a write through another pointer, a copy or clear of a larger block, or another module would not be found. The stores of the neighbouring bytes `0x51e2` to `0x51e4` that were read are byte stores. The behaviour was not confirmed in the running original game.

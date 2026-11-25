# Cleanup with a Mouse holding a toy stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Options > Cleanup with a Mouse holding a toy stopped the game, because the port answered the removed sprite's `+1c` and `+20` only for the tables of live sprites, and by then the sprite's table is AlpoSprite's own. This page gives the failure, its cause and the checks that verify the fix.

Answering only for the
tables of live sprites, Options > Cleanup with a Mouse holding a toy stopped the
game ("Native script sprite attachment requires
invokeUnknownNativeScriptSpriteAttachmentVirtual").

Evidence: `tests/petz/native-cleanup-mouse-held-toy-original.test.mjs` builds the
Family Room with its Mice, takes the Cheese out of the Case with a press,
makes a Mouse pick it up through Mouse `+394` with the arguments of its
state 4 (a cat in the room eats the Cheese before a Mouse walks to it), runs
the command and five updates: the Cheese is gone, the Mouse holds nothing and
the game runs on. It stopped with the message above before the fix.
`tests/petz/native-script-sprite-attachment.test.mjs` has the same drop on a bare
Mouse and a sprite with table `5b5510`, and
`tests/petz/test_native_script_sprite_attachment.py` pins the table store, the two
slots, `4b2670` and the Mouse's `+460`, `+3a0` and `+10`. Not run for this
fix: a pet carrying another pet at Cleanup (CleanUpPlaypen runs ResetPet for
both, the carried pet because its Host casts to an AlpoSprite).

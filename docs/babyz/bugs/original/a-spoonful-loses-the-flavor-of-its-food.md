# A spoonful loses the flavor of its food

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When the baby bites a spoonful, the Food Blob it chews takes the spoon's flavor after the spoon has been emptied, so every spoonful counts as flavor 13 whatever food it came from. This page gives the defect, its evidence and why the port keeps it.

**Defect.** `BabySprite::PossiblyChompDownOnFood` (VA `0x59ff67`) first empties the spoon with `Sprite_Spoon::ClearFood` (the call at `0x5a0130`), which sets the spoon's flavor, adjective 7, to 13 (VA `0x63e1cc`). Only then does it make the Food Blob and give it the spoon's flavor, read at `0x5a02b7`. The flavor that `Sprite_Spoon::SetFood` copied from the jar or bowl when the spoon took its portion (VA `0x63e221`) is gone by then. A food held out by the hand keeps its flavor, because that branch reads the food's own adjective (`0x5a0445`).

**Effect.** `BabyJustAteSomething` reads the flavor only to give a food of flavor 5 its smaller gain in fatness ([what a meal changes](../../feeding.md#what-a-meal-changes)). None of the three foods in the refrigerator has flavor 5 in the reference installation's saved records, so each of their spoonfuls adds the 3 to fatness that its food's own flavor would. Whether another routine reads the chewed Food Blob's flavor was not traced.

**Port.** The prepared Kitchen keeps the original order: [entry playback](../../../../web/babyz/entry-playback.mjs) hands every swallowed spoonful to the meals with flavor 13. The [spoon's Node test](../../../../tests/babyz/kitchen-spoon.test.mjs) checks the meal's flavor, and the [spoon comparison](../../../../tests/babyz/test_installed_spoon.py) pins the bytes of both instructions in the reference `Babyz.exe`.

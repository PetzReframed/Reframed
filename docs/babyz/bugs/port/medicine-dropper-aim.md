# The Medicine Dropper stayed upright

A Medicine Dropper taken from the top of a bottle always showed its resting picture. Moving the hand to the side of a baby's face could leave the tip well away from the mouth.

## Cause

The page treated both the full and empty dropper as fixed pictures. The original calls `RunUpdateTugging` from `Sprite_Dropper::RunUpdate` (`0x624646`). It chooses between the nearest mouth and Medicine Bottle and uses a separate grip and tip to [align the dropper](../../toys.md#the-medicine-dropper).

## Fix

The [hand](../../../../web/babyz/intercom.mjs) uses the [live ball drawing](../../../../web/babyz/live-models.mjs) for the current turn and dose. The tip follows the baby while it takes [medicine](../../illness.md#the-medicine-on-the-pages). The [feeding state](../../../../web/babyz/entry-playback.mjs) keeps measuring from the pointer so pulling the hand more than 100 pixels from the mouth still ends suckling.

## Checks

The [cabinet tests](../../../../tests/babyz/medicine-cabinet.test.mjs) cover the grip, tip, movement between updates, emptying and return to the bottle. The [feeding tests](../../../../tests/babyz/kitchen-feeding.test.mjs) check a tie with the bottle, a hidden bottle and release at the distance boundary. The [installation comparisons](../../../../tests/babyz/test_installed_medicine_cabinet.py) check the original instructions, the models supplied by both cabinets and the full and empty resting pictures. The exact timing of a turn in the running original remains unverified.

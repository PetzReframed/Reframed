# A Medicine Bottle stayed silent when a baby played with it

The [toy handler](../../../../web/babyz/intercom.mjs) skipped all uses of a Medicine Bottle. The original bottle handles the dropper separately, then delegates other uses to the ordinary sprite handler at module offset `0x19aa`. Neither cap state has a special animation for this use.

A baby using the bottle in hand now makes its slow drop sound. On the floor the bottle makes that sound from speed 30. The cap and any dropper in the player's hand stay where they are.

[Use tests](../../../../tests/babyz/toy-used.test.mjs) cover the speed boundary. [Cabinet tests](../../../../tests/babyz/medicine-cabinet.test.mjs) check the uncapped bottle with the dropper in hand.

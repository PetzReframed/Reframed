# Lifting a baby out of the bath left the water silent

The bath could splash as a baby went in and moved around. Lifting the baby out left the water silent and a still bath stayed still.

The original [bath](../../clothing.md#the-bath-and-the-bubble-suit) plays one of five moving-water recordings whenever the baby leaves the tub. If the last slosh has ended, the tub first starts a medium or large one. Lifting during a slosh lets it finish.

The [pickup handler](../../../../web/babyz/entry-playback.mjs) now does both when the hand lifts the baby, including before the tub takes off the clothes. A lift from the floor in the bubble suit leaves the water alone.

The [generated cases](../../../../tests/babyz/nursery-crib.test.mjs) cover still water, the first few updates, two babies using the same bath, a guest and a second pickup on the floor. The [installed comparisons](../../../../tests/babyz/test_installed_bath.py) check the move out of the tub and the tub’s removal and sound routines.

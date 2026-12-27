# A baby missed a visit to the crib or couch

An awake baby on the couch could notice a playmate and form a first impression. The playmate never came over. The [house](../../../../web/babyz/entry-playback.mjs) required both babies to be on the floor before it sent an invitation or started a [greeting](../../autonomous-play.md#greeting-a-playmate).

## The invitation

The original [glance](../../live-drawing.md#the-glance) looks for characters in the room. The crib, couch and [changing table](../../clothing.md) use ledges. The baby stays in the room's character list. An introduction adds goal 10 at priority 98 and sends event 24 to the other baby (`0x530bb8`, `0x530dbe`). Event 24 lets the recipient choose its own greeting (`0x5317ef–0x5318a6`). The [ledge goal](../../sleep.md#putting-the-baby-to-bed) has priority 100 (`0x5c39c2–0x5c3a1f`).

Plan 12 asks the visitor to approach within 200 pixels and 50 units of turn (`0x56c717–0x56c74c`). A raised target can send the visitor to wait below the horizon in state 54 (`0x562bd2–0x562c15`). The first chance to give up comes after four completed actions (`0x5639a8–0x5639cf`). If the approach succeeds, step 4 dates the visitor's meeting and starts the gesture. Step 5 ends a paired greeting when the partner stops. A visitor who never received a gesture can continue alone (`0x56c757–0x56c895`).

## On the page

Either baby can notice the other. Only the visitor starts walking. On the changing table the seated baby's priority 100 goal keeps a greeting from interrupting a diaper change. The invitation identifies the sender and its current placement, so lifting a baby before the next update withdraws its invitation. A missing or sleeping playmate also ends a visit. The visitor can also bring a toy or aim a throw at the seated playmate. The original checks the toy's height on a failed pickup (`0x543692–0x5436b4`). The target of a directed throw comes from the room's baby list (`0x453d46`). A priority 100 sit prevents answering the [gift](gifts-on-a-pillow.md) or stopping the sit to react to a hit.

[Room tests](../../../../tests/babyz/idle-goal.test.mjs) place generated babies on a couch, a changing table and at a raised crib. They cover a greeting without a reply, a closer third baby, a named gift, a throw, lifting or hiding the target and a baby falling asleep while the player is away. The [glance](../../../../tests/babyz/test_installed_glance.py) and [locomotion](../../../../tests/babyz/test_installed_locomotion.py) comparisons identify the instructions. The exact approaches at the stock room heights have not been compared with the running game.

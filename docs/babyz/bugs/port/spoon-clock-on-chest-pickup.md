# Spoon stays in the chest after a room change

Place a Spoon in the open Frog, travel from the Kitchen to the Nursery and take the Spoon out. On a page using the browser clock the Spoon moved to the Nursery while its picture stayed in the chest. The hand never picked it up.

[The Spoon](../../../../web/babyz/spoon.mjs) moved a pending dip to the new room by calling `moveTo` on its timer. The browser also has a `moveTo` method, which expects two window coordinates. Only the timer group created for the individual Spoon now receives the room change. A shared clock stays where it is.

[The generated Kitchen test](../../../../tests/babyz/kitchen-spoon.test.mjs) checks both kinds of clock and a cancelled grab. [The rebuilt house check](../../../../tests/babyz/check_built_house.py) takes the Spoon out beside another stored toy and drops it in the Nursery.

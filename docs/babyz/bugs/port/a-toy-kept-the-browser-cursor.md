# Picking up a toy kept the browser cursor

Take the Rubber Star Ball in the Playroom and hold it for a moment. Previously the toy followed the pointer but the hand never closed. A picture book had the same problem.

`AlpoSprite::RunClicks` starts at hand 0, reads the sprite's grab cursor and queues the transition at `0x640671–0x64069b`. Release goes back to 0 at `0x6407b7–0x6407bf`. The usual grip is 4. Balls, bottles, spoons and several other classes select 5. A seed switches when it starts growing. `XCursor::Push` skips the starting state in the row at `0x782900`.

The [house](../../../../web/babyz/house-travel.mjs) follows the room's held toy. A new grab interrupts the previous sequence. Letting go during a grab queues the release after it. Each frame keeps its own cursor hotspot. A cancelled pointer, leaving the house window or entering another room clears the sequence without changing a baby's petting or walking cursor.

The [original checks](../../../../tests/babyz/test_installed_chest.py) trace the two grips and compare their four sequences and hotspots. The [room checks](../../../../tests/babyz/house-travel.test.mjs) cover quick release, a baby's take, cancellation and touch. The [house browser check](../../../../tests/babyz/check_built_house.py) checks the cursor URL on the ball.

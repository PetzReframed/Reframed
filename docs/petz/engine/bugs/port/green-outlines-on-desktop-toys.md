# Green outlines on toys in Desktop mode

Some Petz 5 toys have partially transparent pixels around their edges. The Bacon Treat Bag, for example, uses both one-third and two-thirds coverage along its outline. In a room, these pixels pick up the colour of the floor or the object behind the bag.

In Desktop mode the game marked empty space with bright green. Blending a toy edge into that green produced a new colour that the window treated as part of the toy. This left a green fringe visible against the player's desktop.

The sprite renderer now draws one or two pixels out of every three with the toy's own colour wherever a partial edge meets empty desktop space. The pattern moves with the toy. Over a pet or another toy, the edge blends with the artwork underneath as it does in a room.

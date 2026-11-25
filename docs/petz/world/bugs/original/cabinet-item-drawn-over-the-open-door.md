# An item in a Kitchen cabinet is drawn over the open door

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

An open Kitchen cabinet in the original draws a stored item in front of the slanted edge of its open door. This page gives the evidence in the original program, the port's correction and the checks that verify it.

An open Kitchen cabinet draws a stored item in front of the edge of its open
door. It was seen in play with a Candy Hearts box ("Luvz") on the lower shelf of
the cabinet right of the sink, and the original game was confirmed to do the
same.

- **The draw order:** `Sprite_Cabn::Draw` (`4e05b0`) draws the open cabinet's
  `DoorA` frame first (`AlpoSprite::Draw`, `4ac7e0`). That one picture holds
  both the interior and the open door. It then calls each stored toy's
  `DrawAwayFrameTo` (`+2d4`, `4ebd50`), which passes the toy's own draw rect as
  both the rect and the clip. The sprite blit (`43a970`) clips to nothing else.
- **The cells:** `FixRects` (`4e0140`) cuts the cells from the rectangular
  `ToyzA`, and `MoreAwayFrameTo` (`4ebc20`) clamps an item only to its cell.
  The open door's inner edge is slanted. `ToyzA` reaches under it in cabinet D
  (door edge x 710–720, `ToyzA` from 708), in cabinet E (edge x 923–935,
  `ToyzA` to 929) and by one pixel in cabinet C. An item beside the door
  therefore covers the door's edge. Most toys do this in D's left cells; some
  wide toys do it in E's right cells. No Kitchen stock item does.

[The cabinet](../../../../../web/petz/native-kitchen-cabinet.js)
keeps a table of the door's inner edge for every `ToyzA` row, read from the
original cabinet art. Before a stored item draws, the screen pixels from that
edge outward inside the item's rectangle are kept, and they are put back after
it. The item is drawn behind the door. Its cell, its rectangle for clicks and
drops, and saves are unchanged.
`tests/petz/native-kitchen-cabinet-door-draw.test.mjs` draws a real Candy Hearts box
in D's two left cells and a Green Picture Frame in E's lower-right cell, at
every cell offset, and finds no door pixel covered.
`tests/petz/test_native_kitchen_cabinet_door_edges.py` recomputes the edge table
from the original art and pins the draw order.
`tests/petz/check_browser_native_kitchen_cabinet_door.py` opens cabinet D with real
input on the production page and checks the screenshot against the original
door edge.

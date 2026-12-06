# The open fridge door rose above the cabinet in the widescreen restored Kitchen

The open door had a tall rounded cap above the fixed cabinet rim. The shape came
from the fixture artwork, rather than vertical scaling or an incorrect drawing
position.

The [day fixture](../../../../../resources/shared/widescreen/wide-p4-kitchen-fridge-door.jxl)
and [night fixture](../../../../../resources/shared/widescreen/wide-p4-kitchenn-fridge-door.jxl)
use a shallow rounded cap aligned with the cabinet rim. The repair occupies only
the upper-left 45 by 32 pixels of each 236 by 397 fixture. All pixels outside
that rectangle remain unchanged, including the cabinet interior, shelves and
lower door edge. The [drawing bounds](../../../../../web/petz/native-wide-kitchen-door.js)
retain their existing position and dimensions.

Both JPEG XL files preserve the repaired RGBA pixels losslessly. Full room
composites and enlarged top-edge crops were inspected through the native drawing
path in both lighting states, including its four-level alpha coverage. The
door differences stay inside the repaired corner. The closed-room floor join has
its own [small corner repair](widescreen-kitchen-fridge-corner-joins.md).
Browser gameplay verification remains pending.

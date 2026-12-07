# Small corner joins in the widescreen restored Kitchen fridge

The open fridge had rough cap edges and a jagged blue notch between its narrow
door leaf and the cabinet's upper rim. Its lower hinge join also had a broken
outline against the floor. The closed fridge had a blurred triangular floor patch
between its lower-left corner and the dishwasher. Both defects were embedded in
the artwork.

The [day door](../../../../../resources/shared/widescreen/wide-p4-kitchen-fridge-door.jxl)
and [night door](../../../../../resources/shared/widescreen/wide-p4-kitchenn-fridge-door.jxl)
use a shallow rounded cap and narrow, continuous hinge outlines at the upper
and lower joins. These local image edits preserve the cabinet interior and
shelves. The [day background](../../../../../resources/shared/widescreen/wide-p4-kitchen.jxl)
and [night background](../../../../../resources/shared/widescreen/wide-p4-kitchenn.jxl)
use a continuous floor texture and contact shadow at the closed corner. Each
background correction changes 648 pixels within a 52 by 25 rectangle.

All pixels outside the small repair masks remain unchanged. The daytime
background keeps its native-center restoration marker, with only the repaired
floor patch made opaque. Classic artwork, cabinet dimensions, shelves and
interaction geometry remain unchanged.

The four JPEG XL files round-trip the integrated pixels losslessly. All four
day/night and open/closed compositions were visually inspected through
[native room restoration](../../../../../web/petz/native-wide-room.js) and the
[native door compositor](../../../../../web/petz/native-wide-kitchen-door.js),
including enlarged before/after corner crops. These are asset and compositor
checks. Browser gameplay verification remains pending.

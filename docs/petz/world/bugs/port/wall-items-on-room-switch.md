# Wall decorations moved when changing room sizes

A clock hung to the right of the window in the widescreen Family Room
could end up over the curtains after switching to the smaller room.
Classic recovery treated the clock like a loose toy, and the offscreen
check could also pull it inside the new window.

Mounted decorations now retain their room coordinates. The game checks
the available wall when entering a room and when the visible area or
extended wall changes. If the whole decoration no longer fits, it stays
in the room's saved object list but drops out of drawing and interaction.
It reappears in place when the wall is available again. Loose and carried
items still use the normal offscreen rules.

The [Family Room checks](../../../../../tests/petz/native-wide-room-regions.test.mjs)
exercise the School Clock over a window, at the viewport edge and on the
extended wall. The [recovery checks](../../../../../tests/petz/native-wide-room-recovery.test.mjs)
cover a saved clock and a loose toy.

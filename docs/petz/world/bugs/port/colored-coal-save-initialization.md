# Restoring colored coal stopped initialization

A saved room containing a colored coal decoration could stop during game
initialization. Its saved color was read, but requesting a redraw reached an
unhandled virtual method before restoration could finish.

The [initialization dispatcher](../../../../../web/petz/native-family-room-toy-initialization.js)
forwarded Coal's inherited position and saveable methods but omitted its dirty
method at slot `+4c`. [Coal color restoration](../../../../../web/petz/native-coal.js)
uses that method after applying the saved palette. The dispatcher now forwards
it to the existing Alpo dirty implementation, preserving its own and parent
invalidation behavior.

The [color regression](../../../../../tests/petz/native-coal-colors.test.mjs)
saves a colored decoration through native options and restores it through the
initialization dispatcher. It reproduced the missing callback before the fix
and now verifies the saved color, size, physical and saveable flags, dirty
flags, and released automatic storage. It does not replace the dirty callback
with a test stub. Browser gameplay acceptance remains pending.

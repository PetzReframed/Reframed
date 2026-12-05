# Debug room outlines were offset from the displayed scene

The room-geometry overlay drew region, shelf and interaction bounds 128 pixels
above and to the left of the corresponding scene geometry. Stationary objects,
including the open Case, showed the same displacement as pets.

The native renderer draws into a front surface with a 128-pixel margin. Its
final screen copy removes that margin. The overlay used the shell's viewport
origin instead of the source surface's origin, so the copy offset displaced
its lines a second time.

The [geometry collector](../../../../../web/petz/browser-debug-geometry.js)
captures the front surface's actual origin and final copy offset together.
It verifies the source bitmap and retains only the combined numeric transform.
Immediate toggles use that displayed transform. Unrelated bitmap copies do not
replace it.

[Options checks](../../../testing/options-and-windows.md#room-boundary-and-hitbox-overlay)
describe component coverage and its browser acceptance limits.

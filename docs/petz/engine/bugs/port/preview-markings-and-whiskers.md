# Markings and whiskers could change in a pet preview

A pet that looked right in the game could lose a marking, show whiskers
in its new coat colour or fail to load in a picture. The editor, Petz
Player and Rehome picture renderer share the preview drawing code.

The game can write a small direction component such as `1e-005` in
`[Paint Ballz]`. The [field reader](../../../../../web/petz/editor/lnz-fields.js)
and [asset reader](../../../../../server/petz/assets.py) now read the whole
number in each of the three direction columns. When opposite child and
adult directions cancel during growth, the
[projection](../../../../../web/shared/paintball-geometry.js) follows the
game's signed rotation and clipping rules. Falling back to the adult
direction made the marking jump at that age. For unprojected paint,
the game centres the previous rectangle again on the next draw. Even a
clipped rectangle can affect that calculation when the sum of its edges
wraps. The [placement test](../../../../../tests/petz/native-ballz-paint.test.mjs)
checks a continuous clip and individual Player poses against the game,
including a skipped draw and a change in parent size.

The [circle renderer](../../../../../web/shared/ball-surface.js) clips
paint against the parent's original fur even when the underlying highlight
is smooth. It handles thin edges and the special negative outline modes.
For a large marking with outline mode `-2`, the inner circle can exceed
the game's 129-row table. The preview keeps the fill and omits the edge
when no row is defined.

The [preview](../../../../../web/petz/texture-body.js) restores the order
of whiskers on base and added balls before assigning twitch samples.
Each whisker takes its ink from the tip's definition before dye or depth
shading. The palette index distinguishes transparent ink from visible ink
of the same colour.

The [circle tests](../../../../../tests/petz/native-clipped-circle.test.mjs)
compare plain and textured paint with the game drawing routine.
The [picture tests](../../../../../tests/petz/pet-picture-render.test.mjs)
cover growth through the age where opposite directions cancel.

# The far tree and the cut leaves ended in pasted shapes at the widescreen Back Yard's old right edge

In the widescreen restored Back Yard the far tree behind the fence ended in a dark
pointed shape just right of the original room rectangle. The leaves of the big tree
that the rectangle's right edge cuts ended in short round caps, and the dark one in a
disc. This page gives the cause, the fix and its checks.

The earlier artwork continued the far tree with its own last columns mirrored about
the edge, under an outline that falls away from the tree's top. The tree's dark lower
part, which narrows into the gap between two pickets at the edge, became a closed
dark diamond. Each cut leaf was closed with a round cap of its own last five columns,
mirrored. The leaves move. The game draws the leaf animation over the original
picture only, so a still tip beside the edge has to fit every frame.

The [installed artwork](../../../../../resources/shared/widescreen/wide-p4-backyard.jxl)
continues the far tree's crown for about 26 columns. Its outline runs on from the
tree's top at the edge and curves down to the first new picket. Its leaves are pieces
of the far tree itself, dark where the tree is in shade at the edge. Each cut leaf
ends in a pointed tip, the longest 13 columns long. A tip starts only from rows that
a leaf covers at the edge in every frame of the animation.

Pointed tips alone left two clusters floating without a supporting branch. A small
generated twig now joins their stems and enters from above the frame. The
[day](../../../../../resources/shared/widescreen/wide-p4-backyard-twig.jxl),
[night](../../../../../resources/shared/widescreen/wide-p4-backyardn-twig.jxl) and
[overcast](../../../../../resources/shared/widescreen/wide-p4-backyardr-twig.jxl)
fixtures preserve its transparent edges. Each is 32 by 48 pixels at room position
1440, 0. The matching background changes only the visible twig pixels in that area.

The rightmost leaf animation contains opaque sky pixels. Drawing those unchanged
would erase the twig as leaves moved. The
[fixture compositor](../../../../../web/petz/native-wide-yard-lighting.js)
identifies sky colours from a clear strip of the original picture, then blends the
twig over clean sky where its alpha is nonzero. Moving leaves remain in front.
Sampling clean sky avoids restoring an old leaf silhouette when a leaf moves away.
The [room renderer](../../../../../web/petz/native-wide-room.js) applies this layer
only to the restored rightmost leaf actor. Classic retains its original sprite.

All 60 frames were rendered through the native sprite drawing path in each of the
three lighting states. The complete backgrounds, frame sheets and enlarged joins
were visually inspected. JPEG XL round trips preserve every RGBA value, and pixels
outside the small background repair are unchanged. The
[shader regression](../../../../../tests/petz/native-wide-yard-lighting.test.mjs)
checks sky revealed by moving leaves, foreground occlusion, transparent edges and
absence of old leaf silhouettes in all three palettes. Browser gameplay
verification remains pending.

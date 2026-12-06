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

The assembled daytime, night and overcast pictures were reviewed at native
resolution and enlarged across the edge. In the earlier daytime artwork every leaf
pixel of the first five added columns equalled its mirror image across the edge, and
so did 77 of the far tree's 92 pixels in the first four. In the installed picture 17
of the far tree's 130 pixels in those four columns do. The 60 frames of the leaf
animation were decoded. In the last column of the original picture rows 0 to 1, 5 to
17 and 26 to 35 are leaf in each of them, and the tips begin on rows 1, 6 to 17 and
27 to 34 of the first added column. Every fifth frame was laid over the installed
daytime picture, and the tips join the moving leaves in each. In a frame where a leaf
covers more rows at the edge than its tip does, those rows end at the edge. These are
artwork checks. The room has not been checked in browser gameplay, and the animation
was not laid over the night or the overcast picture.

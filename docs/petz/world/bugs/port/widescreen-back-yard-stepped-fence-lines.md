# The widescreen Back Yard's posts and gap lines ran in steps

In the widescreen restored Back Yard the posts and the dark gap lines between the
pickets in both wings ran down in stair steps. In the right wing two dark lines ran
side by side along one post, and the lines at the far right broke into offset
pieces. This page gives the cause, the fix and its checks.

The original fence is seen from slightly above, so its lines lean. The lean grows
with the distance from the middle of the picture. A dark line moves sideways by
about 0.03 pixel per row at the picture's left edge, stands upright near x 500 and
moves about 0.03 pixel per row the other way at the right edge. The earlier artwork
took each wing pixel from the fence one or more sections away and corrected the lean
by whole pixels. A line copied that way kept the lean of the line it came from and
moved a whole pixel each time the correction grew by one, so it ran down in steps.
Where the first choice of section held a place that the artwork used only once, such
as the knothole picket, the grass or the post with grass in front of it, those
pixels came from another section, whose lines landed a pixel or two away. The right
wing's first post came from another section than the pickets beside it, and the
pickets brought the edge of their own section's post along, so two post edges ran
side by side.

The [installed artwork](../../../../../resources/shared/widescreen/wide-p4-backyard.jxl)
draws each gap line and post edge of the wings row by row. Each row is taken from a
row of an original gap line whose dark centre lies at the same place inside its pixel
as the new line's centre in that row, so the line moves sideways gradually. The lean
of each place comes from a straight-line fit through the edges of the original's four
posts. The original's post at x 478 stands almost upright, so the dark core of each
post edge is drawn from a leaning gap line too. Each gap line below the rail
continues its own line above the rail, and each post has one line on each side. The
[widescreen artwork notes](../../extended-rooms.md#artwork-and-lighting) describe the
rest of the room.

The assembled daytime, night and overcast pictures were reviewed at native
resolution and enlarged along the posts and gap lines of both wings. In the daytime
picture the dark centre of each line was also followed row by row, over 11 lines of
the left wing and 10 of the right wing. Between two rows a centre moves by 0.6 pixel
or more 20 times, against 71 times in the earlier artwork. Over 15 lines of the
original fence left of the tree it never does. No wing line strays more than 0.8
pixel from a straight line fitted to it, where lines of the earlier artwork strayed
up to 1.5 pixels. The moves that remain show as single-pixel kinks at native size.
The wings' lines lean by 0.030 to 0.056 pixel per row in the left wing and by 0.032
to 0.060 the other way in the right wing. A straight-line fit through the lean of
all measured lines of the original gives about 0.008 pixel per row more for those
places, which is about one pixel over the height of the fence. The last rows of each
picket and post go straight down, so a post bends slightly at its foot. These are
artwork checks. The room has not been checked in browser gameplay.

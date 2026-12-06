# Widescreen playrooms

**Options → General Options → Gameplay → Widescreen playrooms** adds playable space on both sides of a room and extends its floor toward the player. At present only the restored Petz 4 rooms open the wider view, with the artwork available for the current lighting. The 15 built-in Petz 5 rooms have widescreen artwork too. The game keeps that artwork and the code that draws it, and shows those rooms in Classic. [`wideRoomOffered`](../../../web/petz/wide-room-art.js) names the rooms that open the wider view, and the [room compositor](../../../web/petz/native-wide-room.js) asks it when a room's picture is selected, so a room that is not offered is never announced to the page as a wide room. What this page says about the Petz 5 rooms describes that retained artwork and code. Computers start in widescreen, including desktop browsers. Phones start in Classic, and the game remembers the player's choice.

## Room layout

The widescreen playfield measures 1920 × 1080 pixels. The original 1024 × 768 room begins at (448, 0). Each side adds 448 pixels, and the floor extends 312 pixels below the original room. The original picture, built-in fixtures, pets, toys and Toy Case keep their native size. Custom playscenes use their own dimensions.

A desktop window that fits the original room shows it pixel for pixel. As the window gets smaller, it shows less of the two side extensions and the extra floor. Windows too small for the original room scale it down to fit. Phones fit the whole widescreen playfield when the option is enabled.

## Artwork and lighting

The game selects the [widescreen artwork](../../../resources/shared/widescreen) for the current room set and lighting. In Petz 5 rooms and most daytime Petz 4 rooms, the original room rectangle comes from the native bitmap. The Petz 4 Adoption Center, Circus, Snow Scene and Snow travel scene use complete paintings across the whole widescreen view, including their centers, so their surfaces remain continuous. Classic retains the original bitmap. Two Petz 5 rooms have visible frame edges inside the expanded view. Widescreen replaces the two black rows at the bottom of the Snow Scene and the discolored last row and rightmost column of South Seas Island. If the selected artwork is unavailable, the game uses Classic.

The ten Petz 4 rooms with Petz 5 counterparts can use a relit widescreen picture at night. General Options controls the clock in both editions. Adoption Center, Back Yard, Beach, Family Room and South Seas Island can also use an overcast picture during daytime rain or snow. Precipitation continues over the night picture after dark. Each relit picture includes the original room rectangle in its new lighting. Fixtures, pets and precipitation are drawn over it. The two closets and five travel scenes use daytime artwork. Turning widescreen off restores the original Petz 4 daytime picture.

Fantasy Castle uses its original room, complete with the knight and Magic Book. Its unused alternate castle bitmap has no widescreen asset. See [Fantasy Castle and Haunted Mansion](fantasy-castle-and-haunted-mansion.md) for the original game's backdrop and prop behavior.

The restored Toy Closet is extended with the pixels of its own original picture.
Each added wallpaper column repeats a complete original column at the row its
circle takes on the wallpaper's diagonal lattice, and the sticks alternate direction
as they do in the original. The white baseboard continues at the height of each
edge, and the cabinet's shadow fades out left of the old edge. The carpet is quilted
from large pieces of the original carpet that continue the mottling around them.
The leaves that the original right edge cuts end in short tips of their own colour.
The artwork also replaces the darker outermost carpet columns and rows of the
original picture, which would otherwise outline the old frame.

The restored Clothes Closet is extended the same way. Its wallpaper repeats about
every 127 pixels along a row and every 120 rows, seen in slight perspective, so each added
wall pixel is the original pixel one or more pattern periods away in the same row,
taken from the clean wall left of the closet or between the outlet and the plant.
Near both old edges the paper takes over the slightly darker tone of the original
edge and returns to the lit wall within a few dozen pixels. The baseboard and every
plank line continue from their own rows, and the planks below the original picture
take the rows of planks further up, with plank heights that keep growing towards
the player. The plant's shadow on the baseboard and floor ends softly right of the
old edge. No pixel of this room's original picture is replaced.

The restored Back Yard is extended from its own original picture as well. Its main
fence repeats from post to post, so the left wing is that fence a whole number of
sections away, at the original fence's height. The camera looks down on the fence a
little, so its lines lean, more the further they stand from the middle of the
picture. Each post edge and gap line of the wings is drawn row by row from original
lines, each row from a row of an original line whose dark centre lies at the same
place inside its pixel, so the line moves sideways gradually rather than in
whole-pixel jumps. Right of the tree the original fence climbs for one section and
is level again at the old right edge. The right wing continues that higher, level
fence in the warmer tone of its sunlit boards. Its picket tops are the main fence's,
mirrored and raised to that height. Picket tops that stand against the sky have the
dark outline that the original draws there. Behind the fence stand sky of the same
rows, copies of two original trees at the far left and the continued crown of the
big tree. The crown's continuation is laid from the crown's columns at the edge,
with the sky that shows between their leaves. Where the original shows a tree cut
off, its copy goes on down behind the wing's picket tops, so no strip of sky is left
between them. At the old right edge the far tree ends in a round crown, dark where
the tree is in shade at the edge. The leaves that the edge cuts end in pointed tips.
The game animates these leaves inside the original picture only, so each tip starts
from rows that a leaf covers at the edge in every frame of the animation. A small
painted twig supports the two outer clusters. Matching transparent fixtures keep
it behind the moving leaves in daylight, at night and in overcast weather. The soil
plot's lower edge runs straight on with its fringe of grass. Soil and lawn are laid
from large pieces of the original ground. A piece comes from a place about as bright
as the ground should be where it goes, so the sunlit grass right of the tree
continues as sunlit grass. The broad brightness of the new ground is then set to the
original's, carried smoothly outwards, and the result is reduced to the ground's own
colours by error diffusion. Daisies stand on the new lawn about as densely as on the
original. The artwork also replaces the original picture's brighter last row and the
brighter lawn pixels of its first column, which would otherwise outline the old
frame. The night and overcast pictures keep the middle of the relit picture. Every
pixel around it takes the colour that its original colour has in the relit middle at
the nearest edge, and a fence pixel the colour it has on the original fence.

The restored Kitchen is extended from its own original picture too. Its black and
white floor is a checkerboard in perspective. A projective map fitted to the original
tile edges places every new tile. The floor is drawn from the parts of the original
floor: plain white and black tiles, the soft shadow on the white tiles at the back
left, the faint glow on the black tiles at the front right and the profile of each
kind of tile edge. It is then reduced to the floor's own colours by error diffusion
that continues the original's pattern at each join. Furniture stands along the whole
back wall of the original, so the line where the wall meets the floor appears only in
the extensions. It lies on the tile edge where the stove's back panel puts the wall,
about three tiles behind the furniture fronts, with a baseboard made of the counter's
light grey toe-kick. The gingham wallpaper is seen in slight perspective. A lattice
fitted to its dark squares gives every added wall pixel its place in the pattern. The
pixel takes the mean colour that the original's open wall has at that place, reduced
to the nearest of that wall's own colours. The left wing takes the wall between the
fridge and the window, and the right wing the wall right of the window, so both wings
show the pattern as evenly and in the same light as the open wall of the original.
The fridge's shadow on the strip of wall at the old left edge continues for about ten
pixels and fades out over the next thirty. The dishwasher and the stove that the old
edges cut are completed. The dishwasher's front is about as wide as it is tall, and
the small knob on its control band that the old left edge cuts is completed by its
mirror image. The bands and handle bars of both, and the stove's oven window and
cooktop, continue from their own original columns, and their far ends mirror the ends
the original shows. The stove's back panel ends flush at the cooktop's back corner
with a dark outline, and the stove's right edge, kick strip and foot are made like
those at its left end. The stove's knob that the old right edge cuts in half is
completed by its mirror image and appears four times. The artwork also supplies the
original picture's last column, which is greyer than the floor beside it and would
otherwise outline the old frame. The night picture keeps the middle of the relit
picture. Every pixel around it takes the colour that its original colour has on the
same surface of the relit middle at the nearest edge.

The restored Beach is extended from its own original picture as well. The far dunes
run on as broad, gentle hills. The shaded dune at the left edge falls into a trough
and rises to a second dune, and the sunlit dunes on the right keep their light. Their
outlines continue from original outline columns of the same height, slope and tone,
and their sand is laid from small pieces of the original dunes. On the right the
fence recedes along the crest of the near dune. Copies of the three upright posts
left of the leaning post stand further and further away, each smaller than the last,
and the two wires run on from the leaning post to each of them with a slight sag.
The wires are drawn from the original wire's own pixels. Right of the leaning post
the artwork replaces the short ends of the original wires that the old edge cuts.
The crest's shadow line continues from long pieces of the original crest, with grass
tufts of the original on it. The sand is laid from large pieces of the original sand
of about the same depth, with their light and shade taken out. The original's light
and shade are then carried outwards along the rows, so the shade at the foot of the
near dune continues across the left side. The result is reduced to the sand's own
colours by error diffusion. The artwork also replaces a darker strip of the original
picture's last column in the sunlit far dune, which would otherwise mark the old
right edge. The night and overcast pictures keep the middle of the relit picture,
except around the rope and in that strip, which are relit from the daytime picture.
Every pixel around the middle takes the colour that its original colour has in the
relit middle at the nearest edge. Their sky continues the relit sky, and at night
each side has about as many stars for its area of sky as the middle.

The restored Gypsy Circus uses a complete widescreen backdrop in both daytime and
nighttime lighting. The tent and ground use the prepared image throughout, including
the original room rectangle. The compositor does not paste the native bitmap over
its center or apply a first-column repair mask. Native fixtures remain separate
sprites with their existing positions and interactions. Classic uses the original
bitmap. The Circus travel scene retains its separate artwork and restoration rules.

The restored Gypsy Circus travel scene is extended from its own original picture as
well. Its night sky continues the original sky at each old edge and gives way, within
120 pixels, to the colour the sky has at the original's left edge in the same row, so
the glow of the right lamp fades out into the right side. The sky is made of the four
colours of the original sky's dither and of the original's own star pixels. The fence
and the trees continue on the left, and the big tent with its lights and ropes on the
right. The green flag on the right gate post, which the old edge cuts, ends in two
pointed tails, and the rod of the banner on that post ends just past the banner's top
corner. Below the original the canvas of the tents and the booth runs on stripe by
stripe, laid from the original's own canvas above the old edge, and darkens gradually
towards its base. The artwork also replaces the original picture's darker last row and
the darker part of its first column, which would otherwise outline the old frame. The
picture uses only colours of the original picture.

The restored South Seas Island is extended from its own original picture as well. The
sky, the haze over the horizon and the far sea's wave streaks run on to the left at
their own rows, and the far beach's edge continues to the left. The water's edge is
continued as a smooth curve: it levels out to the left and keeps descending to the
right below the original picture. On the right the palm grove goes on for a short way
and ends where the dune comes down to the horizon. Its added palms are the original
grove's own, and its far end is the grove's left end mirrored. The sand and the shallow
water are built from the original's own sand and water, with the original's broad
brightness carried outwards. The water below the old bottom edge has the plain, sandy
grain of the original water, and the light patch that the original's bottom edge cuts
fades out a short way below it. The daytime picture uses only colours of the original
picture. The artwork also replaces the darker pixels of the original picture's first
column and last row, which would otherwise outline the old frame. The night and
overcast pictures keep the middle of the relit picture apart from that column and row,
and the added parts are relit to match it.

The restored South Seas Island travel scene is extended from its own original picture
as well. Its sky carries the colour that the original sky has at each old edge outwards
along the rows, with the haze over the horizon and a few clouds in the sides. The
horizon runs on from each old edge. Each side's sea grows outwards from the old edge in
pieces of the original sea. A piece comes from about the same distance below the
horizon as its place, so the wave streaks stay thin near the horizon and grow larger
towards the bottom, and the streaks that an old edge cuts run on across it. Below the
original the sea is laid from the original's lowest sea rows. The island, the pirate
ship and its reflection are not copied. The picture uses only colours of the original
picture. The artwork also replaces the original picture's darker last row, the darker
lower part of its first column and the part of its last column whose pixels break the
wave streaks, which would otherwise outline the old frame.

The restored Snow Scene uses complete daytime and nighttime backdrops. Its travel
intro also uses one complete image. The compositor draws each prepared 1920 by 1080
picture throughout the center, side extensions and added foreground. The room no
longer uses a last-column sky repair mask, and the intro no longer restores its
original center over the prepared scene. Classic keeps both original bitmaps. The
Petz 5 Snow Scene retains its separate rule that replaces only the two black bottom
rows of its native center. See the [Snow artwork repair](bugs/port/widescreen-snow-artwork.md)
for the defects and verification limits.

The restored Arabia room is extended from its own original picture as well. Its floor
continues the original floor in the same perspective. The slabs' joints run on across
the old edges, the narrow red bricks recur between the slabs, and the two rows of
patterned stones go on to both sides. The left wall continues as shadowed plaster with
its two red bands, which widen towards the viewer, and the back wall as light plaster
with its bands at the heights they have at the old edge. The bright, rough patch of
plaster that the old right edge cuts near the top of the back wall goes on into the
right side and closes there. The daytime picture uses only colours of the original
picture. The artwork also replaces the original picture's darker last row and the darker
floor part of its first column, which would otherwise outline the old frame. The night
picture keeps the middle of the relit picture apart from that row and column, and the
added parts are relit to match it.

The restored Arabia travel scene is extended from its own original picture as well. Its
sky continues the original sky's colour row by row out of each old edge, with whole
clouds of the original set into it at the rows they come from. The mountains continue
as stretches of the original's own range from beside the city. The desert has the
original ground's colour for its depth, with the colour just inside each old edge
carried outwards, and over it the original ground's own ripple of short dark dashes and
light flecks. The two light trails run on out of the side edges along their slant and
fade out. The bushes and tufts that the old edges cut go on with parts of other
original bushes and tufts, and original pebbles, tufts, bushes and cracks are set out
on the added ground. The artwork also replaces the darker part of the original
picture's last row and darker stretches of its first column, which would otherwise
outline the old frame. The picture uses only colours of the original picture.

The restored Wild West is extended from its own original picture as well. On the left
the sky and the level horizon run on, and the corral fence runs on and comes nearer.
Two more posts stand where posts fall in perspective, and the rails are drawn from the
original rails. The flat stone under the lower rail and the big rock that the old left
edge cuts end in rounded ends. On the right the building front goes on bay after bay,
with two more window bays. Below the windows the walls are boards nailed across, laid
in rows from boards of the original's lower walls with their ends staggered from row to
row. The wagon wheel that the old right edge cuts is completed, and the wall behind it
shows between its spokes. The crate, the stone under it, and the plank and the board on
the ground run on past the old edge and end there. The ground is built from the
original's broad colour, its light and shade and its grain, and is reduced to the
ground's own colours by error diffusion. Around the old lower right corner, where the
original's ground is smoothest, the added ground is laid instead from pieces of the
original's ground and of the added ground elsewhere, each chosen to continue the light
and dark pattern around its place. The daytime picture uses only colours of the
original picture. The artwork also replaces the original picture's darker last row and
the darker pixels of its first column, which would otherwise outline the old frame. The
night picture keeps the middle of the relit picture apart from those pixels, and the
added parts are relit to match it. From row 512 down the added parts have their daytime
colours at night, as the original's ground does.

The restored Wild West travel scene shows open desert with boulders, a far plain and
clouds around the original picture. Beside the old frame the artwork runs on from the
original's own surfaces. Left of the old left edge the small butte, the far plain and
the slab continue at their own rows, and below the old bottom edge the foreground
ledge continues to an irregular front. Each of these meets the wider desert along an
irregular line away from the frame. The cliff goes on for about 100 columns past the
old right edge and about 70 rows below the old bottom edge, inside a drawn outline with
a rounded base. The agave at the old bottom edge closes on its base below the original
picture. The sky of both sides has the original sky's colour at each height. The
picture uses only colours of the original picture. The artwork also replaces the
original's darker last row and the darker pixels of its first column, which would
otherwise outline the old frame.

The Petz 5 Family Room extends the original wall molding's bevels, highlights and
fine grain along both sides. Each side uses its adjacent native rail pixels in
daylight, at night and in overcast weather.

The Petz 5 Adoption Center's side extensions continue the original brick courses
and stone cap. Each edge retains its original course heights and lighting.

The Petz 4 Adoption Center uses the complete painting in daylight, at night and
in overcast weather. Its static facade and combined Dogz and Catz logo remain
part of the painting in every resource mode. When the widescreen artwork is
installed, the [Adoption Center draw routine](../../../web/petz/native-adoption-sprite-drawing.js)
skips the original facade overlay. Pet availability and adoption controls keep
their native behavior, and door animations adapt to the backdrop's lighting.
Classic retains its original artwork and drawing behavior.

The Petz 5 Kitchen's cream dishwasher has a silver handle panel and black timer panel.
The yellow stove has four electric coils. These appliance pixels use the existing
native-frame alpha overlay in both lighting versions. Other room pixels retain their
current artwork.

The restored Kitchen's dishwasher shows a deeper top and shaded right side. Its
daytime painting crosses the native left edge through a small alpha-marked patch.
The rest of the original center remains unchanged apart from its repaired last
column. The night painting uses the same appliance geometry in its cooler palette.

In both Kitchens the fridge stands at the left edge of the original room, and its
door swings open toward the left wing. An open cabinet draws one picture that holds
its interior and its open door
([Kitchen cabinets](room-contents.md#kitchen-cabinet-stock-is-live-nested-content)),
and the fridge's picture ends at the original picture's left edge. Widescreen draws a
wider picture of the whole open fridge in its place, through the
[Kitchen door module](../../../web/petz/native-wide-kitchen-door.js). The fridge's
drawn area widens by the columns its door reaches, and its shelves, cells and click
area keep their original rectangles. The
[room geometry](../../../web/petz/wide-room-geometry.js) gives each Kitchen its own
door picture. The Petz 5 Kitchen's door reaches 25 columns into the left wing. One
picture serves both of its lighting states, because its night picture hardly changes
around the fridge. The restored Kitchen's door reaches 14 columns. Its generated
door leaf ends beside the cabinet base, with transparent padding below it inside
the unchanged 236 by 397 sprite canvas. The cabinet interior keeps its existing
pixels and shelf positions. A separate night sprite matches the room's cooler
lighting. Classic draws the original picture.

## Preparing artwork

Create and repair raster artwork with the image generation/editing tool. Prepare
each lighting state and window state before packing, then inspect the assembled
room with its native restoration and overlays. The
[art packer](../../../tools/petz/pack_widescreen_art.py) accepts final 1920 by 1080
PNGs in `--outpaints`: `ROOM.png`, `ROOMN.png` and `ROOMR.png` for each supported
state. Family Room also requires 409 by 528 window sheets named
`FAMILYROOM-window.png`, `FAMILYROOMN-window.png` and `FAMILYROOMR-window.png`.
Room names are explicit positional arguments. `--restored` selects the restored
room set, and `--originals` supplies the native 1024 by 768 PNGs used for restoration.

The packer checks all selected inputs and dimensions before encoding. It preserves
prepared pixels through native-center masking and lossless JPEG XL checks, without
generating texture, blending seams, registering geometry or deriving lighting and
window states. The restored Adoption Center, Gypsy Circus, Snow Scene and Snow
travel scene are packed whole, without a native-center input or mask. For both
Kitchens and the restored Beach, Toy Closet, Back Yard, Gypsy Circus travel scene,
South Seas Island, South Seas Island travel scene, Arabia, Arabia travel scene, Wild
West and Wild West travel scene
it keeps the prepared pixels that differ from the original picture and marks them with
alpha. The restored Kitchen allows appliance edits only at native columns 0 to 36,
rows 143 to 351. The Toy Closet may differ only in its darker outer carpet columns and rows,
the Back Yard only in its last row and in the lawn of its first column, and the
Beach only where the rope crosses the old right edge (columns 992 to 1023 from row
110 to row 144, and columns 986 to 1023 from row 145 to row 167) and in its last
column from row 173 to row 203. The Gypsy Circus travel scene may
differ only in its last row and in its first column from row 190 to row 640. The South
Seas Island may differ only in its last row and in its first column from row 64 down. The Arabia room may
differ only in its last row and in its first column from row 488 down. The Arabia travel
scene may differ only in its last row from column 480 on and in its first column from
row 240 down. The Wild West may differ only in its last row and in its first column
from row 77 down. The Wild West travel scene may differ only in its last row and in its
first column from row 55 to row 762. The South Seas Island travel scene may differ only
in its last row, in its first column from row 450 down and in its last column from row
300 to row 549. Output
defaults to the `packed` subdirectory of `--work`. Inspect
fresh decodes in the final composition, including every changed state and boundary,
before installing staged files. Codec and component checks do not establish
browser gameplay acceptance.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, these rooms and scenes were each opened once and the window
was compared with the installed artwork drawn over the original picture. They are
Arabia, the Back Yard, the Beach, the South Seas and the Wild West by day and at night,
the Toy Closet, the Clothes Closet, and the travel scenes to Arabia, the South Seas and
the Wild West. The window shows the first 1,058 rows of a picture. The three travel
scenes equalled their pictures in every pixel shown. In the rooms every differing pixel
lay in the Case, in a toy or another sprite of the room such as the Back Yard's moving
leaves, in the closets' shelves and their controls, or in the top of a line of the
page's text in the last two rows. The overcast pictures of the Back Yard and the South
Seas were not compared, nor were the Family Room, the Kitchen, the Circus and the Snow
Scene. No pet was out and nothing was played, so this does not establish browser
gameplay acceptance.

## Pets and toys

Pets and toys can enter the side extensions and the added floor. The native surface map supplies the horizon, bounce and footstep material from the nearest original edge, except where a restored room gives an extension its own floor horizon (see [Activity regions](#activity-regions)). Furniture and doors keep their original positions and interactions. Ledges retain their native geometry except for the restored Adoption Center's exposed walls. See [Rooms in general](rooms.md) for shared collision and room rules.

### Adoption Center wall ledges

The restored Petz 4 Adoption Center has usable ledges along both exposed walls
in widescreen. In native `[left, top, right, bottom]` coordinates, the original
right-wall ledge `[720, 191, 975, 193]` extends to `[720, 191, 1472, 193]`.
A second ledge `[-448, 191, 40, 193]` follows the left wall. The gap between
them keeps the building and bushes outside the usable ledges. These are
native ledge rectangles used by gameplay and the debug overlay. Returning to
Classic restores the original right ledge and removes the added left ledge.
Pets using a removed extension leave their ledge state before its geometry is
retired. Plans aimed at that extension are cleared. Pets perched within the
original right ledge can remain there.

### Hidden lair anchors

Some rooms use invisible lair sprites beyond the Classic boundaries as
entrances and holding points for visitors such as mice. In both room sets,
the [lair extension](../../../web/petz/native-wide-room-lairs.js) keeps these
anchors beyond the same edge when widescreen artwork is installed. Fully
offscreen anchors move outward by the added space: 448 pixels on each side
or 312 pixels below the room, preserving their original margin. Visible or
partly visible lairs keep their positions. Native movement updates the lair
and its contained sprites together. Returning to Classic or leaving the room
restores the original anchors.

## Activity regions

Restored Petz 4 rooms extend selected native activity regions into their added
terrain. These regions tell gameplay where it can choose destinations for
actions such as digging, planting and rolling. They are separate from the
room boundary, shelf geometry and individual interaction hitboxes.

The [region extension](../../../web/petz/native-wide-room-regions.js) preserves
the original rectangle rows and adds terrain-appropriate rectangles around
them. The Back Yard also completes the missing right fence panel just inside
the original edge. It updates the native rectangle vectors, selection weights
and aggregate bounds together. Gameplay and the debug region overlay therefore
use the same extended data.

| Restored room | Expanded regions | Added terrain |
| --- | --- | --- |
| Adoption Center | `0`, `2`, `8` | Grass on both sides and below the original room. The central path is excluded only between the original bottom and native y = 820; grass below that is available. |
| Back Yard | `2`, `4`, `8`; soil region `0` | Added floor for the first three regions. Digging soil extends only to the left, within its original vertical band. |
| Beach | `0`, `4`, `8`; sky region `6` | Added sand and sky. Sunbathing region `7` stays on the original rug. |
| Circus | `0`, `8`, `10` | Added floor. |
| Snow Scene | `4`, `8`; sky region `6` | Added floor and sky. Snowball placement also uses the extended snow ground. |
| South Seas Island | `0`, `4`, `8`; sky region `6` | Side extensions preserve the shoreline's vertical limits. The water below the original room is excluded from floor activities. Sky extends to the sides. |
| Wild West | `0`, `8`; sky region `6` | One rectangle in each side extension, from the lowest floor line of that side down, and one below the original room. Sky extends to the left side only, because the building fills the right side. |

Region `3` describes wall and mounting surfaces. It extends in Family Room,
Kitchen, Arabia, Back Yard, Wild West, Clothes Closet and Toy Closet. Normally,
a source band that reaches an original room edge continues into that side
extension, and the floor horizon limits its height. The Family Room's
widescreen window is excluded from the mounting area. Its added right wall
is usable from the ceiling to the trim at native y = 289. The window sheet
includes bare wallpaper, so only its visible frame overhang at
`[1024, 0, 1040, 233]` is excluded from that extension. Clocks and picture
frames use the same wall regions, with the frame's usual lower clearance.

Back Yard mounting follows individual fence panels and excludes the structural
posts on both sides. Its original fence ledge extends left, and the exposed
right rail has a separate ledge, with the tree gap retained. Seed planting
uses region `2`, which covers the added soil and lawn. The smaller digging
region `0` does not restrict planting.

Kitchen mounting covers the added wallpaper while excluding the dishwasher,
stove and trim. Its floor horizon follows the exposed tiles and retains the
appliance footprints. The restored Kitchen's dishwasher stands across the old
left edge, and the wide picture shows its whole top. The top has a ledge on the
rows of the counter ledges, `[-148, 150, 5, 165]`, inside the top's slanted ends
at every row. The stove keeps no ledge, as the authored counter ledge ends at
its left side. Wild West adds one native ledge along the top rail of each of
the three fence spans of its left extension, `[-448, 169, -326, 171]`,
`[-288, 166, -142, 168]` and `[-108, 164, 0, 166]`, leaving both posts outside
the supports. Each flat ledge ends on the first row of its rail's top edge, so
a toy rests with its lower edge on the rail. Its floor horizon follows the
fence feet, wall base and fixtures crossing the original edges in stepped
bands. On the left it climbs from row 296 at the picture's edge to row 272
below the fence, four to eight rows below the posts' feet, and drops to row 328
for the last 32 columns, where the rock that crosses the old edge ends. On the
right it keeps row 376 for 24 columns, under the crate and its stone, and runs
along the building's foot at row 304 from there. Its floor activity regions do
not take one strip for each band. Each
side extension adds one rectangle from the lowest floor line of its bands down
(row 328 on the left, row 376 on the right), so no fence, rock or wall lies
inside it. The ground between the stepped feet and that line can be walked on
and stays outside the activity regions, as the ground beside the authored
rectangles does. Gameplay and the debug horizon read the same
[surface-map extension](../../../web/petz/native-wide-room-surface-map.js).
The Kitchen profile also joins the restored fridge's base across its original
left edge. Stored floor columns and material data remain unchanged, and Classic
uses the original heights.

The Wild West's ledges and floor bands were measured on a fresh decode of the
installed daytime picture and drawn over the daytime and night pictures, which
show the fence, the rock and the building's foot in the same places. The checks
in [native-wide-room-wild-west.test.mjs](../../../tests/petz/native-wide-room-wild-west.test.mjs)
pass in an asset-free source fixture. In a desktop browser, with the game loaded
from the source server and the restored rooms shown in widescreen, the Room
geometry overlay drew the three ledges along the rail tops and the floor horizon
below the posts' feet, beside the rock and along the building's foot. A ball from
the Case released just above each rail came to rest with its lower edge on that
ledge's last row, on rows 171, 168 and 166, and a seed packet rested on the right
span the same way. A pet walking or perching there was not tried.

The Beach's first floor columns stand under the umbrella, where the floor
begins at the foot of the pole (row 264). Its left extension shows open sand
instead, so the floor horizon climbs from the old edge in nine 8-row steps, the
slope the authored map has on the umbrella's other side, to row 184 below the
dune crest and row 192 for the last 88 pixels. The right extension keeps the
authored edge height along the fence feet. Where added floor lies above the
floor of the copied edge column, the
[surface lookup](../../../web/petz/native-alpo-event-sound.js) answers with
that column's floor material, so footsteps and footprints treat the added sand
as sand. The bounce lookup reads the copied column at the point's own row.

The restored Arabia room has no floor map of its own and uses the Arabia
module's map, whose first columns start the floor at row 488 and whose last at
row 448. In the wide picture the left wall runs towards the viewer, so its foot
drops one row every four columns outwards from the old left edge, to row 600 at
the picture's edge. The back wall's foot drops about one row every twenty
columns outwards from the old right edge, to row 470. The floor horizon follows
both in steps of four rows, sixteen columns to a step on the left and eighty on
the right. Each step starts at the lowest row the wall foot reaches in it, so
no row of a wall is floor. Where an added floor line lies below the floor of the
copied edge column, the surface lookup gives the rows between them the material
that column has above its floor, so an added wall does not answer as floor.

The Toy Closet's plant covers its original right edge, so the added right wall
has an explicit mounting area above the trim. The small leaf overhang into
the extension stays excluded. The original wall, furniture and outlet regions
keep their authored boundaries.

Fixed regions `5`, `9`, `11`, `12` and `13`, other shelves and ledges, and actor
hitboxes retain their native geometry. Empty regions and regions generated
dynamically by the room are left to their original routines. Returning to
Classic or leaving a room restores its original region data. Lighting
changes reuse the extension without appending duplicate rectangles or
increasing their selection weights.

Added and extended ledges remain attached to their room during travel, so
items resting on them stay supported when the room is revisited. Temporary
activity vectors, floor profiles and Snow ground bounds still reset on exit.
Turning widescreen off, changing room sets or closing the game releases the
retained supports. During entry, mounted items keep their positions while
the larger backdrop loads.

## Bugs

- [Restored Beach ambience kept daytime colours at night](bugs/port/restored-beach-daytime-fixtures-at-night.md)
- [Items fell from widescreen ledges after room travel](bugs/port/widescreen-ledge-items-fell-after-travel.md)
- [Hidden lair anchors fell inside widescreen rooms](bugs/port/widescreen-hidden-lairs.md)
- [Activity regions stayed inside the original room](bugs/port/extended-room-activity-regions-stayed-small.md)
- [The widescreen Beach's left floor began at the umbrella's foot](bugs/port/widescreen-beach-left-floor.md)
- [The floor ran up the walls in the widescreen Arabia room's added sides](bugs/port/widescreen-arabia-wall-floor.md)
- [The dishwasher's top was not a ledge in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-dishwasher-top-no-ledge.md)
- [Texture bands around widescreen room frames](bugs/port/widescreen-texture-bands.md)
- [Darker carpet edges outlined the old frame in the widescreen Toy Closet](bugs/port/widescreen-toy-closet-frame-outline.md)
- [A brighter last row and first lawn column outlined the old frame in the widescreen Back Yard](bugs/port/widescreen-back-yard-frame-outline.md)
- [The widescreen Back Yard's fence dropped at the old right edge](bugs/port/widescreen-back-yard-fence-step.md)
- [The widescreen Back Yard's posts and gap lines ran in steps](bugs/port/widescreen-back-yard-stepped-fence-lines.md)
- [The far tree and the cut leaves ended in pasted shapes at the widescreen Back Yard's old right edge](bugs/port/widescreen-back-yard-right-edge-ends.md)
- [Sky showed between trees and picket tops in the widescreen Back Yard](bugs/port/widescreen-back-yard-sky-behind-picket-tops.md)
- [The first picket stepped at the widescreen Back Yard's old left edge](bugs/port/widescreen-back-yard-first-picket-step.md)
- [The big tree's crown changed tone at the widescreen Back Yard's old left edge](bugs/port/widescreen-back-yard-crown-tone.md)
- [The widescreen Back Yard's right wing repeated one picket top](bugs/port/widescreen-back-yard-repeated-picket-top.md)
- [The picket tops' outline had gaps in the widescreen Back Yard's wings](bugs/port/widescreen-back-yard-picket-top-outlines.md)
- [A greyer last column outlined the old frame in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-frame-outline.md)
- [The open fridge door ended at the old left edge in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-door-cut.md)
- [The open fridge kept its daytime colours at night in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-daylight-at-night.md)
- [The open fridge door rose above the cabinet in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-top-profile.md)
- [Small corner joins in the widescreen restored Kitchen fridge](bugs/port/widescreen-kitchen-fridge-corner-joins.md)
- [A darker strip of the last column marked the old right edge in the widescreen Beach](bugs/port/widescreen-beach-frame-outline.md)
- [A darker first column outlined the old frame in the widescreen restored Gypsy Circus](bugs/port/widescreen-circus-frame-outline.md)
- [Seams and repeated buildings in the widescreen Circus interior](bugs/port/widescreen-circus-interior-artwork.md)
- [The widescreen Gypsy Circus travel scene's sky was streaked and stepped at the old edges](bugs/port/widescreen-circus-travel-scene-sky.md)
- [A band below the old frame in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-bottom-band.md)
- [A darker last row and first column outlined the old frame in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-frame-outline.md)
- [A darker first column and last row outlined the old frame in the widescreen South Seas Island](bugs/port/widescreen-south-seas-frame-outline.md)
- [The original's last row and outer columns outlined the old frame in the widescreen South Seas Island travel scene](bugs/port/widescreen-south-seas-travel-scene-frame-outline.md)
- [A darker line in the sky marked the old right edge of the widescreen Snow Scene](bugs/port/widescreen-snow-scene-sky-line.md)
- [Seams and repeated terrain in the widescreen Snow room and intro](bugs/port/widescreen-snow-artwork.md)
- [A darker last row and first column outlined the old frame in the widescreen Arabia room](bugs/port/widescreen-arabia-frame-outline.md)
- [A darker last row and first column outlined the old frame in the widescreen Arabia travel scene](bugs/port/widescreen-arabia-travel-scene-frame-outline.md)
- [A darker last row and first column outlined the old frame in the widescreen Wild West](bugs/port/widescreen-wild-west-frame-outline.md)
- [A darker last row and first column outlined the old frame in the widescreen Wild West travel scene](bugs/port/widescreen-wild-west-travel-scene-frame-outline.md)
- [The sky region covered the building front in the widescreen restored Wild West](bugs/port/widescreen-wild-west-sky-region-on-building.md)
- [Lavender patches in the added ground of the widescreen Wild West at night](bugs/port/widescreen-wild-west-night-ground-patches.md)
- [Blue speck beside the widescreen Family Room curtain](bugs/port/widescreen-family-room-curtain-speck.md)
- [Bright block beside the nighttime Family Room window latch](bugs/port/widescreen-family-room-night-window-glare.md)
- [Mixed lighting and a Classic-size flash during widescreen room changes](bugs/port/widescreen-room-transitions.md)

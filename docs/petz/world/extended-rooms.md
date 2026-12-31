# Widescreen playrooms

**Options → General Options → Gameplay → Widescreen playrooms** adds playable space on both sides of a room and extends its floor toward the player. At present the restored Petz 4 rooms and the Nursery, which both room sets share, open the wider view, with the artwork available for the current lighting. The 15 built-in Petz 5 rooms have widescreen artwork too. Apart from the Nursery the game keeps that artwork and the code that draws it, and shows those rooms in Classic. [`wideRoomOffered`](../../../web/petz/wide-room-art.js) names the rooms that open the wider view, and the [room compositor](../../../web/petz/native-wide-room.js) asks it when a room's picture is selected, so a room that is not offered is never announced to the page as a wide room. What this page says about the Petz 5 rooms describes that retained artwork and code. Computers start in widescreen, including desktop browsers. Phones start in Classic, and the game remembers the player's choice.

## Room layout

The widescreen playfield measures 1920 × 1080 pixels. The original 1024 × 768 room begins at (448, 0). Each side adds 448 pixels, and the floor extends 312 pixels below the original room. The original picture, built-in fixtures, pets, toys and Toy Case keep their native size. Custom playscenes use their own dimensions.

A desktop window that fits the original room shows it pixel for pixel. As the window gets smaller, it shows less of the two side extensions and the extra floor. Windows too small for the original room scale it down to fit. Phones fit the whole widescreen playfield when the option is enabled.

The phone touch bar's **Scale to Screen** mode fits that complete playfield.
**Native Room** temporarily uses the small-room layout and adapts its visible
boundaries to the available screen area, without changing the saved widescreen
preference. See [phone room views and zoom](../interface/touch-and-phone.md#phone-mode).

## Artwork and lighting

The game selects the [widescreen artwork](../../../resources/shared/widescreen) for the current room set and lighting. In Petz 5 rooms other than the Nursery and most daytime Petz 4 rooms, the original room rectangle comes from the native bitmap. The Nursery and the Petz 4 Adoption Center, Circus, Snow Scene and Wild West, together with the Circus, Snow, Wild West and South Seas travel scenes, use complete paintings across the whole widescreen view, including their centers, so their surfaces remain continuous. Classic retains the original bitmap. Two Petz 5 rooms have visible frame edges inside the expanded view. Widescreen replaces the two black rows at the bottom of the Snow Scene and the discolored last row and rightmost column of South Seas Island. If the selected artwork is unavailable, the game uses Classic.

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
bitmap. The Circus travel scene uses its own separate painting.

The restored Gypsy Circus travel scene uses one complete 1920 by 1080 painting,
including its center. Iron fences connect to both gate posts and continue to the
frame edges with consistent heights, intact rings and connected rails. The blue
and yellow tent has one continuous roof and wall behind the right fence. The
gateway, lamps, flags and ticket booth keep the recognizable original composition.
Sky and ground continue across the whole scene without a restored native rectangle.
This intro has one night-looking image, with no separate lighting variants or
room-specific sprite fixtures. The scenery and lights are part of the static
backdrop. Its ambience and transition to the Circus room are unchanged, and Classic
keeps the original bitmap.

The restored South Seas Island extends the sky, far sea and beach to the left,
with the palm grove continuing to the right until the dune reaches the horizon.
The dry ground, including its small plants and stones, is a continuous generated
painting beneath the animated foreground water. The sky, distant sea and upper
palm canopy retain the existing artwork in each lighting state. The daytime
compositor restores the original center above the permitted ground footprint,
apart from the narrow border and foliage repairs. Night and overcast use complete
relit pictures. Classic keeps the native room bitmap. The travel scene has its own
static painting.

The wave reuses the existing Petz 5 `BeachWaves.spr` animation. Its 31 frames
share a fixed 1024 by 144 source canvas projected across the 1920-pixel room,
with a 436-pixel depth and translation along the curved shoreline. Transparent
native runs and premultiplied frame blending retain the foam detail while the
sand remains visible through the wash. The water recedes completely to expose
the dry ground. Only the current and adjacent frames are decoded, rather than
keeping a full animation atlas in memory.

[Room delivery](../../../web/petz/native-asset-store.js) loads the existing Beach
packet before entering South Seas, including when it is the saved starting room.
The native compositor verifies the Beach resource and its module before installing
the dry backdrop. A missing or invalid wave leaves the previous surface intact
and permits Classic fallback. No separate water images are downloaded. The
geometry and export contract are in
[wide-room-geometry.js](../../../web/petz/wide-room-geometry.js) and
[runtime_assets.py](../../../server/petz/runtime_assets.py). The [shore wash](beach-and-south-seas.md#restored-widescreen-shore-wash)
describes the cycle and pet contact. Its
[verification record](../testing/rooms-beach-south-seas-and-arabia.md#restored-south-seas-shore-wash)
distinguishes component coverage from visual and browser acceptance.

The restored room's [pirate ship](beach-and-south-seas.md#restored-room-pirate-ship)
enters at the visible left edge in Classic and widescreen, keeping the native
animation and dock position. It remains a separate sprite over the backdrop.

The restored South Seas Island travel scene uses one complete 1920 by 1080 daytime
painting. Its horizon, sky and ocean continue across the former center and both
extensions, with consistent wave scale and palette. The island, pirate ship and
reflection are part of the static image. No separate ship or water sprite is drawn
over it, and the room's animated shore wash does not run during travel. Classic
keeps the native travel bitmap. The
[composition checks](bugs/port/widescreen-south-seas-travel-scene-frame-outline.md)
cover the full decoded image and the former native boundaries without claiming
browser gameplay acceptance.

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

The Petz 5 Family Room extends the original wall molding's bevels, highlights and
fine grain along both sides. Each side uses its adjacent native rail pixels in
daylight, at night and in overcast weather.

The Petz 5 Adoption Center's side extensions continue the original brick courses
and stone cap. Each edge retains its original course heights and lighting.

The Petz 4 Adoption Center uses the complete painting in daylight, at night and
in overcast weather. Its static facade, combined Dogz and Catz logo and standing
Lost and Found cork board remain part of the painting in every resource mode.
When the widescreen artwork is installed, the
[Adoption Center draw routine](../../../web/petz/native-adoption-sprite-drawing.js)
skips the original facade overlay. Pet availability and adoption controls keep
their native behavior, door animations adapt to the backdrop's lighting and
opening the large Lost and Found board at night selects its nighttime corkboard.
Classic retains the 8-bit Petz 4 backdrop with the added cork board and its
native drawing behavior.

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
window states. The restored Adoption Center, Gypsy Circus and its travel scene,
Snow Scene and its travel scene, Wild West and its travel scene, and the South Seas Island travel scene
are packed whole, without a native-center input or mask. For both
Kitchens and the restored Beach, Toy Closet, Back Yard,
South Seas Island, Arabia and Arabia travel scene
it keeps the prepared pixels that differ from the original picture and marks them with
alpha. The restored Kitchen allows appliance edits only at native columns 0 to 36,
rows 143 to 351. The Toy Closet may differ only in its darker outer carpet columns and rows,
the Back Yard only in its last row and in the lawn of its first column, and the
Beach only where the rope crosses the old right edge (columns 992 to 1023 from row
110 to row 144, and columns 986 to 1023 from row 145 to row 167) and in its last
column from row 173 to row 203. South Seas Island allows its last row, its first
column from row 64 down, column 1 at
rows 321 to 327, columns 1022 to 1023 at rows 480 to 488, and column 1023 at
rows 18 to 156. The narrow extra strips join the stones and palm foliage to the
extension. It also permits the generated ground, including small plants and
stones, at and below the boundary interpolated through canvas points
`(448, 176)`, `(620, 179)`, `(700, 177)`, `(820, 160)`, `(980, 138)`,
`(1090, 125)`, `(1170, 119)`, `(1300, 116)` and `(1500, 124)`, rounded down
to the nearest row. The sky, distant sea and upper palm canopy above that line
remain protected apart from the specified narrow repairs. The Arabia room may
differ only in its last row and in its first column from row 488 down. The Arabia travel
scene may differ only in its last row from column 480 on and in its first column from
row 240 down. Output
defaults to the `packed` subdirectory of `--work`. Inspect
fresh decodes in the final composition, including every changed state and boundary,
before installing staged files. Codec and component checks do not establish
browser gameplay acceptance.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, these rooms and scenes were each opened once and the window
was compared with the installed artwork drawn over the original picture. They are
Arabia, the Back Yard, the Beach and the South Seas by day and at night,
the Toy Closet, the Clothes Closet, and the travel scene to Arabia.
The window shows the first 1,058 rows of a picture. The Arabia travel
scene equalled its picture in every pixel shown. In the rooms every differing pixel
lay in the Case, in a toy or another sprite of the room such as the Back Yard's moving
leaves, in the closets' shelves and their controls, or in the top of a line of the
page's text in the last two rows. The overcast pictures of the Back Yard and the South
Seas were not compared, nor were the Family Room, the Kitchen, the Circus and the Snow
Scene. No pet was out and nothing was played, so this does not establish browser
gameplay acceptance. The complete Circus and South Seas Island travel paintings
have no current browser acceptance result.

## Pets and toys

Pets and toys can enter the side extensions and the added floor. The native surface map supplies the horizon, bounce and footstep material from the nearest original edge, except where a restored room or the Nursery supplies a floor horizon for the wider view (see [Activity regions](#activity-regions)). Furniture and doors keep their original positions and interactions. Ledges retain their native geometry except for the restored Adoption Center's exposed walls. See [Rooms in general](rooms.md) for shared collision and room rules.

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

The Nursery uses one running area across the clear floor in front of the
crib and changing table. Its width and depth follow the visible room. The
floor reaches the baseboard beside and between the furniture, with a step
around the lamp. The outlet and both ledges keep their original positions.

Restored Petz 4 rooms extend selected native activity regions into their added
terrain. These regions tell gameplay where it can choose destinations for
actions such as digging, planting and rolling. They are separate from the
room boundary, shelf geometry and individual interaction hitboxes.

In restored rooms, the [region extension](../../../web/petz/native-wide-room-regions.js) preserves
the original rectangle rows and adds terrain-appropriate rectangles around
them. The Back Yard also completes the missing right fence panel just inside
the original edge. It updates the native rectangle vectors, selection weights
and aggregate bounds together. Gameplay and the debug region overlay therefore
use the same extended data.

The added rectangles keep only the part of the room the window shows, so pets
choose spots the player can see. A window that hides part of a wing or of the
added floor narrows them, a wholly hidden rectangle is left out, and a resize
fits them again at the next update. The authored rectangles stay exact.

The debug overlay joins touching or overlapping boxes of the same activity into
one outline per connected area. It keeps gaps, obstacle holes and different
activity purposes separate. This removes internal divisions caused by small
floor steps without changing the native boxes or how pets select destinations.

| Restored room | Expanded regions | Added terrain |
| --- | --- | --- |
| Adoption Center | `0`, `2`, `8` | Grass on both sides and below the original room. The central path is excluded only between the original bottom and native y = 820; grass below that is available. |
| Back Yard | `2`, `4`, `8`; soil region `0` | Added floor for the first three regions. Digging soil extends only to the left, within its original vertical band. |
| Beach | `0`, `4`, `8`; sky region `6` | Added sand and sky. Sunbathing region `7` stays on the original rug. |
| Circus | `0`, `8`, `10` | Added floor. |
| Snow Scene | `4`, `8`; sky region `6` | Added floor and sky. Snowball placement also uses the extended snow ground. |
| South Seas Island | `0`, `4`, `8`; sky region `6` | Side extensions preserve the shoreline's vertical limits. The water below the original room is excluded from floor activities. Sky extends to the sides. |
| Wild West | `0`, `8`; sky region `6` | Added floor follows the fence feet, wall base and fixtures crossing the original edges. Sky extends only into the open left wing. |

Region `3` describes wall and mounting surfaces. It extends in Family Room,
Kitchen, Arabia, Back Yard, Wild West, Clothes Closet and Toy Closet. Normally,
a source band that reaches an original room edge continues into that side
extension, and the floor horizon limits its height. The Family Room's
widescreen window is excluded from the mounting area. Its added right wall
is usable from the ceiling to the trim at native y = 289. The window sheet
includes bare wallpaper, so only its visible frame overhang at
`[1024, 0, 1040, 233]` is excluded from that extension. Clocks and picture
frames use the same wall regions, with the frame's usual lower clearance.

Wild West's added right wing is wooden wall. It retains mounting region `3` at
`[1024, 0, 1472, 152]` and has no added sky region there. Sky region `6` keeps
its original rectangles and adds only `[-448, 0, 0, 109]` on the left.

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
its left side. Wild West adds one continuous native ledge along each of
the two left fence beams, leaving the intervening post outside both supports.
Each flat ledge uses its rail's midpoint height. Its floor horizon and floor
activity regions share the same ground
profile. Gameplay and the debug horizon read the same
[surface-map extension](../../../web/petz/native-wide-room-surface-map.js).
The Kitchen profile also joins the restored fridge's base across its original
left edge. Stored floor columns and material data remain unchanged, and Classic
uses the original heights.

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

- [Leaving the widescreen Circus could stop the game](bugs/port/widescreen-circus-fixture-travel.md)
- [Wall decorations moved when changing room sizes](bugs/port/wall-items-on-room-switch.md)
- [Exiting a widescreen room tried to resize a destroyed window](bugs/port/widescreen-close-retired-window.md)

- [Restored Beach ambience kept daytime colours at night](bugs/port/restored-beach-daytime-fixtures-at-night.md)
- [Restored Wild West props kept daytime colours at night](bugs/port/restored-wild-west-daytime-props-at-night.md)
- [Items fell from widescreen ledges after room travel](bugs/port/widescreen-ledge-items-fell-after-travel.md)
- [Visible joins in the wide Nursery](bugs/port/wide-nursery-visible-joins.md)
- [The widescreen Nursery kept the Classic running area](bugs/port/wide-nursery-running-zone.md)
- [Hidden lair anchors fell inside widescreen rooms](bugs/port/widescreen-hidden-lairs.md)
- [Activity regions stayed inside the original room](bugs/port/extended-room-activity-regions-stayed-small.md)
- [Pets walked out of view in cropped widescreen rooms](bugs/port/widescreen-pets-walked-out-of-view.md)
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
- [Daytime patches around the nighttime Kitchen taps](bugs/port/widescreen-kitchen-moving-fixture-lighting.md)
- [A darker strip of the last column marked the old right edge in the widescreen Beach](bugs/port/widescreen-beach-frame-outline.md)
- [A darker first column outlined the old frame in the widescreen restored Gypsy Circus](bugs/port/widescreen-circus-frame-outline.md)
- [Seams and repeated buildings in the widescreen Circus interior](bugs/port/widescreen-circus-interior-artwork.md)
- [The widescreen Gypsy Circus travel scene's sky was streaked and stepped at the old edges](bugs/port/widescreen-circus-travel-scene-sky.md)
- [A band below the old frame in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-bottom-band.md)
- [Visible frame edges in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-frame-outline.md)
- [A darker first column and last row outlined the old frame in the widescreen South Seas Island](bugs/port/widescreen-south-seas-frame-outline.md)
- [Clipped stones and a palm seam in the widescreen South Seas Island](bugs/port/widescreen-south-seas-clipped-rocks-and-palms.md)
- [South Seas fell back to Classic when loading its wave](bugs/port/widescreen-south-seas-wave-resource-fallback.md)
- [The original frame remained visible in the widescreen South Seas Island travel scene](bugs/port/widescreen-south-seas-travel-scene-frame-outline.md)
- [A darker line in the sky marked the old right edge of the widescreen Snow Scene](bugs/port/widescreen-snow-scene-sky-line.md)
- [Seams and repeated terrain in the widescreen Snow room and intro](bugs/port/widescreen-snow-artwork.md)
- [A darker last row and first column outlined the old frame in the widescreen Arabia room](bugs/port/widescreen-arabia-frame-outline.md)
- [A darker last row and first column outlined the old frame in the widescreen Arabia travel scene](bugs/port/widescreen-arabia-travel-scene-frame-outline.md)
- [Blue speck beside the widescreen Family Room curtain](bugs/port/widescreen-family-room-curtain-speck.md)
- [Bright block beside the nighttime Family Room window latch](bugs/port/widescreen-family-room-night-window-glare.md)
- [Mixed lighting and a Classic-size flash during widescreen room changes](bugs/port/widescreen-room-transitions.md)
- [Widescreen rooms stayed in Classic size after a server update](bugs/port/widescreen-rooms-after-server-update.md)

# Widescreen playrooms

**Options → General Options → Gameplay → Widescreen playrooms** adds playable space on both sides of a room and extends its floor toward the player. At present only the restored Petz 4 rooms open the wider view, with the artwork available for the current lighting. The 15 built-in Petz 5 rooms have widescreen artwork too. The game keeps that artwork and the code that draws it, and shows those rooms in Classic. [`wideRoomOffered`](../../../web/petz/wide-room-art.js) names the rooms that open the wider view, and the [room compositor](../../../web/petz/native-wide-room.js) asks it when a room's picture is selected, so a room that is not offered is never announced to the page as a wide room. What this page says about the Petz 5 rooms describes that retained artwork and code. Computers start in widescreen, including desktop browsers. Phones start in Classic, and the game remembers the player's choice.

## Room layout

The widescreen playfield measures 1920 × 1080 pixels. The original 1024 × 768 room begins at (448, 0). Each side adds 448 pixels, and the floor extends 312 pixels below the original room. The original picture, built-in fixtures, pets, toys and Toy Case keep their native size. Custom playscenes use their own dimensions.

A desktop window that fits the original room shows it pixel for pixel. As the window gets smaller, it shows less of the two side extensions and the extra floor. Windows too small for the original room scale it down to fit. Phones fit the whole widescreen playfield when the option is enabled.

## Artwork and lighting

The game selects the [widescreen artwork](../../../resources/shared/widescreen) for the current room set and lighting. In Petz 5 rooms and most daytime Petz 4 rooms, the original room rectangle comes from the native bitmap. The Petz 4 Adoption Center uses one complete painting across the whole widescreen view, including its center, so its wall and grass remain continuous. Classic retains the original bitmap. Two Petz 5 rooms have visible frame edges inside the expanded view. Widescreen replaces the two black rows at the bottom of the Snow Scene and the discolored last row and rightmost column of South Seas Island. If the selected artwork is unavailable, the game uses Classic.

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
sections away, with the lean and height the fence has there. Right of the tree the
original fence climbs for one section and is level again at the old right edge. The
right wing continues that higher, level fence with its more pointed picket tops and
the warmer tone of its sunlit boards. Behind the fence stand sky of the same rows,
copies of two original trees at the far left and the continued crown of the big
tree. The soil plot's lower edge runs straight on with its fringe of grass. Soil and
lawn are laid from large pieces of the original ground. A piece comes from a place
about as bright as the ground should be where it goes, so the sunlit grass right of
the tree continues as sunlit grass. The broad brightness of the new ground is then
set to the original's, carried smoothly outwards, and the result is reduced to the
ground's own colours by error diffusion. Daisies stand on the new lawn about as
densely as on the original. The artwork also replaces the original picture's brighter
last row and the brighter lawn pixels of its first column, which would otherwise
outline the old frame. The night and overcast pictures keep the middle of the relit
picture. Every pixel around it takes the colour that its original colour has in the
relit middle at the nearest edge.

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

The Circus travel scene uses native sky dither around its original frame.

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
around the fridge. The restored Kitchen's door reaches 14 columns. Its free edge runs
on toward the room's vertical vanishing point up to the top of the room, and the
part that the original picture cuts off is made of the door's own visible pixels.
The picture is transparent wherever the original picture of the open fridge shows
the room unchanged. The restored night picture is darker around the fridge, most
toward the ceiling, so this door has a night picture as well: the daytime picture in
the light that the night room has at each height. Classic draws the original picture.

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
window states. For the Kitchen and the restored Beach, Toy Closet and Back Yard it
keeps the prepared pixels that differ from the original picture and marks them with
alpha. The Toy Closet may differ only in its darker outer carpet columns and rows,
the Back Yard only in its last row and in the lawn of its first column, and the
Beach only where the rope crosses the old right edge (columns 992 to 1023 from row
110 to row 144, and columns 986 to 1023 from row 145 to row 167) and in its last
column from row 173 to row 203. Output defaults to the `packed` subdirectory of `--work`. Inspect
fresh decodes in the final composition, including every changed state and boundary,
before installing staged files. Codec and component checks do not establish
browser gameplay acceptance.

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
| Wild West | `0`, `8`; sky region `6` | Added floor follows the fence feet, wall base and fixtures crossing the original edges. Sky extends separately. |

Region `3` describes wall and mounting surfaces. It extends in Family Room,
Kitchen, Arabia, Back Yard, Wild West, Clothes Closet and Toy Closet. Normally,
a source band that reaches an original room edge continues into that side
extension, and the floor horizon limits its height. The Family Room's
widescreen window is excluded from the mounting area.

Back Yard mounting follows individual fence panels and excludes the structural
posts on both sides. Its original fence ledge extends left, and the exposed
right rail has a separate ledge, with the tree gap retained. Seed planting
uses region `2`, which covers the added soil and lawn. The smaller digging
region `0` does not restrict planting.

Kitchen mounting covers the added wallpaper while excluding the dishwasher,
stove and trim. Its floor horizon follows the exposed tiles and retains the
appliance footprints. Wild West adds usable supports along the two left fence
beams. Its floor horizon and floor activity regions share the same ground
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

## Bugs

- [Hidden lair anchors fell inside widescreen rooms](bugs/port/widescreen-hidden-lairs.md)
- [Activity regions stayed inside the original room](bugs/port/extended-room-activity-regions-stayed-small.md)
- [The widescreen Beach's left floor began at the umbrella's foot](bugs/port/widescreen-beach-left-floor.md)
- [Texture bands around widescreen room frames](bugs/port/widescreen-texture-bands.md)
- [Darker carpet edges outlined the old frame in the widescreen Toy Closet](bugs/port/widescreen-toy-closet-frame-outline.md)
- [A brighter last row and first lawn column outlined the old frame in the widescreen Back Yard](bugs/port/widescreen-back-yard-frame-outline.md)
- [The widescreen Back Yard's fence dropped at the old right edge](bugs/port/widescreen-back-yard-fence-step.md)
- [A greyer last column outlined the old frame in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-frame-outline.md)
- [The open fridge door ended at the old left edge in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-door-cut.md)
- [The open fridge kept its daytime colours at night in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-daylight-at-night.md)
- [A darker strip of the last column marked the old right edge in the widescreen Beach](bugs/port/widescreen-beach-frame-outline.md)
- [Blue speck beside the widescreen Family Room curtain](bugs/port/widescreen-family-room-curtain-speck.md)
- [Mixed lighting and a Classic-size flash during widescreen room changes](bugs/port/widescreen-room-transitions.md)

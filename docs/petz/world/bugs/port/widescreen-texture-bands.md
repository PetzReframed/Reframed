# Texture bands around widescreen room frames

The restored Toy Closet carpet, Back Yard grass and Circus travel sky could show a rectangular boundary around the original room. The extension used different texture detail, with an additional strip whose grain faded toward the generated artwork. Matching average color did not match the original indexed texture.

The installed Toy Closet and Circus artwork continues the original carpet and sky detail. Review covered their complete assembled backdrops and native-resolution boundary crops. The line that still outlined the Toy Closet's old frame had another cause, the [darker carpet edges of its original picture](widescreen-toy-closet-frame-outline.md).

The installed Back Yard artwork lays its lawn and soil from pieces of the original ground and sets their broad brightness to the original's, in daylight, at night and in overcast weather. Review covered the three assembled backdrops at native resolution, crops of every join and a smoothed, contrast-stretched view of the ground, which shows no outline of the original room. The line along the Back Yard's old lower edge had another cause, the [brighter last row of its original picture](widescreen-back-yard-frame-outline.md).

The restored Kitchen's added wallpaper had taller checks than the original gingham, about 12.3 rows against 10.8, and about twice the contrast between neighbouring pixels. The added parts of its dishwasher and stove did not continue the parts the original shows. The installed artwork lays the wall from whole pattern cells of the original wall and continues both appliances from their own original columns, in daylight and at night. Review covered the two assembled backdrops at native resolution, enlarged crops of every join and smoothed, contrast-stretched views of the white tiles, the black tiles and the wall, which show no outline of the original room. Shown smaller than native size, the added wall's moiré is a little less even than the original wall's. The grey line along the Kitchen's old right edge had another cause, the [greyer last column of its original picture](widescreen-kitchen-frame-outline.md).

The restored Beach's added sand differed from the original sand in grain and brightness, so the old right edge showed down the whole near dune, and its added rope was a thick brown rope where the original has thin wires. The installed artwork lays the sand from pieces of the original sand, carries the original's light and shade outwards and draws the wires from the original wire's own pixels, in daylight, at night and in overcast weather. Review covered the three assembled backdrops at native resolution, enlarged crops of every join, measured colour steps across each old edge and a smoothed, contrast-stretched view of the sand. At normal contrast no outline of the original room shows. In the stretched view the original sand is more mottled than the added sand around it. The line in the far dune at the Beach's old right edge had another cause, the [darker strip of its original picture's last column](widescreen-beach-frame-outline.md).

The Petz 5 Family Room's generated wall molding also differed from the original
rail profile and grain. The installed side extensions retain each adjacent native
edge's molding profile, grain and lighting in daylight, night and overcast artwork.
Pixel comparisons check that only the two molding strips change and that the
original room stays exact.

The Petz 5 Adoption Center's generated brick wall and cap had uneven courses and
changes in stone texture. The installed side extensions continue the original
brick courses and stone cap. The left and right edges retain their original
course heights, which differ slightly, and each lighting variant retains its
native lighting. Pixel comparisons restrict changes to the exterior wall strips.

The retained repairs were inspected at native resolution. Pixel checks verify their unchanged original interiors and exact reconstruction after lossless JPEG XL encoding. These are artwork and codec checks, not browser gameplay acceptance or a claim that every room's seams have been reviewed.

The Petz 4 Adoption Center uses a complete widescreen painting. Restoring its old
center over the painting exposed a rectangle with different wall and grass texture.
The [room compositor](../../../../../web/petz/native-wide-room.js) therefore keeps
the complete picture in each lighting state. Classic still uses the original
bitmap. The [packer](../../../../../tools/petz/pack_widescreen_art.py) accepts its
prepared 1920 by 1080 paintings without native-center masking or restoration.

The building filmstrip also contains opaque pieces of the old facade. When the
widescreen artwork is installed, the
[Adoption Center draw routine](../../../../../web/petz/native-adoption-sprite-drawing.js)
skips that facade overlay. The complete painting supplies the static facade and
combined Dogz and Catz logo in every resource mode. Pet availability and adoption
controls keep their native behavior. Moving door pixels retain their animation
and use [fixture lighting](../../../../../web/petz/native-wide-yard-lighting.js)
to match the backdrop. The door and lock share material colors so the lock's
wooden backing does not inherit the interior floor's lighting. Classic keeps its
original drawing behavior.

Focused pixel checks cover the complete backdrop and lossless encoding, and
visual checks cover the lighting and sprite frames. These component checks do
not establish browser gameplay acceptance, which has not been run.

The [artwork workflow](../../extended-rooms.md#preparing-artwork) requires prepared
lighting and window states made with the image generation/editing tool. Packing
validates inputs, applies runtime masks and checks lossless reconstruction. It
does not generate texture, blend seams or derive replacement states. Encoded files
stay in staging by default for assembled visual review before installation.

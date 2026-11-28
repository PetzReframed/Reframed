# Widescreen playrooms

**Options → General Options → Play Scenes → Widescreen playrooms** adds space to the left and right of all 15 built-in Petz rooms. It starts enabled on desktop computers, including desktop browsers, and disabled on phones. The game remembers the player's choice.

The 1920 × 1080 composition keeps the original room at its original proportions. At that size the original picture occupies the middle 1440 × 1080 pixels and each side adds 240 pixels. The top and bottom of the scene stay at the same height. The background and built-in fixtures grow to fit the window, up to 1920 × 1080. Pets, loose toys, the Toy Case and menus keep their Classic size on large screens. Smaller windows scale the room down to fit. Custom playscenes use their own dimensions.

## Artwork and lighting

Each room keeps its native background in the middle. The [widescreen artwork](../../../resources/shared/widescreen) supplies the left and right edges as a single JPEG XL image. These extensions were generated offline from the original room pictures. The native background selection determines which pair to load. The room stays playable at classic size if the pair is unavailable.

Fantasy Castle uses its original room, complete with the knight and Magic Book. Its unused alternate castle bitmap has no widescreen asset. See [Fantasy Castle and Haunted Mansion](fantasy-castle-and-haunted-mansion.md) for the original game's backdrop and prop behavior.

## Pets and toys

The native renderer gives the original 1024-pixel-wide room 171 more logical pixels on each side. The horizon, bounce and footstep material in each extension continue from the nearest edge of the room's original surface map. Furniture, ledges, doors and other interactive objects keep their original positions. Generated scenery has no extra clickable props.

See [Rooms in general](rooms.md) for shared collision and room rules.

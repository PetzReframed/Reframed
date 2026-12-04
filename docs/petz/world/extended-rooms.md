# Widescreen playrooms

**Options → General Options → Gameplay → Widescreen playrooms** adds playable space on both sides of a room and extends its floor toward the player. The 15 built-in Petz 5 rooms have widescreen artwork. The restored Petz 4 rooms use separate artwork when it is available for the current lighting. Computers start in widescreen, including desktop browsers. Phones start in Classic, and the game remembers the player's choice.

## Room layout

The widescreen playfield measures 1920 × 1080 pixels. The original 1024 × 768 room begins at (448, 0). Each side adds 448 pixels, and the floor extends 312 pixels below the original room. The original picture, built-in fixtures, pets, toys and Toy Case keep their native size. Custom playscenes use their own dimensions.

A desktop window that fits the original room shows it pixel for pixel. As the window gets smaller, it shows less of the two side extensions and the extra floor. Windows too small for the original room scale it down to fit. Phones fit the whole widescreen playfield when the option is enabled.

## Artwork and lighting

The game selects the [widescreen artwork](../../../resources/shared/widescreen) for the current room set and lighting. In Petz 5 rooms and in daytime Petz 4 rooms, the original room rectangle comes from the native bitmap. Two Petz 5 rooms have visible frame edges inside the expanded view. Widescreen replaces the two black rows at the bottom of the Snow Scene and the discolored last row and rightmost column of South Seas Island. If the selected artwork is unavailable, the game uses Classic.

The ten Petz 4 rooms with Petz 5 counterparts can use a relit widescreen picture at night. General Options controls the clock in both editions. Adoption Center, Back Yard, Beach, Family Room and South Seas Island can also use an overcast picture during daytime rain or snow. Precipitation continues over the night picture after dark. Each relit picture includes the original room rectangle in its new lighting. Fixtures, pets and precipitation are drawn over it. The two closets and five travel scenes use daytime artwork. Turning widescreen off restores the original Petz 4 daytime picture.

Fantasy Castle uses its original room, complete with the knight and Magic Book. Its unused alternate castle bitmap has no widescreen asset. See [Fantasy Castle and Haunted Mansion](fantasy-castle-and-haunted-mansion.md) for the original game's backdrop and prop behavior.

## Pets and toys

Pets and toys can enter the side extensions and the added floor. The native surface map supplies the horizon, bounce and footstep material from the nearest original edge. Furniture, ledges and doors keep their original positions and interactions. See [Rooms in general](rooms.md) for shared collision and room rules.

## Bugs

- [Mixed lighting and a Classic-size flash during widescreen room changes](bugs/port/widescreen-room-transitions.md)

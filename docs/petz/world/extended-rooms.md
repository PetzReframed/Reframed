# Widescreen playrooms

**Options → General Options → Gameplay → Widescreen playrooms** adds playable space on both sides of the 15 built-in Petz 5 rooms and extends their floors toward the player. Computers start in widescreen, including desktop browsers. Phones start in Classic, and the game remembers the player's choice.

## Room layout

The widescreen playfield measures 1920 × 1080 pixels. The original 1024 × 768 room begins at (448, 0). Each side adds 448 pixels, and the floor extends 312 pixels below the original room. The original picture, built-in fixtures, pets, toys and Toy Case keep their native size. Restored Petz 4 rooms and custom playscenes use their own dimensions.

A desktop window that fits the original room shows it pixel for pixel. As the window gets smaller, it shows less of the two side extensions and the extra floor. Windows too small for the original room scale it down to fit. Phones fit the whole widescreen playfield when the option is enabled.

## Artwork and lighting

The game selects the [widescreen artwork](../../../resources/shared/widescreen) for the current room and lighting. It draws the native background in the original room rectangle, so its colors and detail come directly from that lighting variant. If the extension is unavailable, the game uses Classic for that scene.

Fantasy Castle uses its original room, complete with the knight and Magic Book. Its unused alternate castle bitmap has no widescreen asset. See [Fantasy Castle and Haunted Mansion](fantasy-castle-and-haunted-mansion.md) for the original game's backdrop and prop behavior.

## Pets and toys

Pets and toys can enter the side extensions and the added floor. The native surface map supplies the horizon, bounce and footstep material from the nearest original edge. Furniture, ledges and doors keep their original positions and interactions. See [Rooms in general](rooms.md) for shared collision and room rules.

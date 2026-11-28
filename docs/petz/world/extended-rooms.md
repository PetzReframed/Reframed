# Extended Petz rooms for 1080p displays

The proposed extended layout gives a stock Petz room a **1920 × 1080** landscape canvas. The original room and sprites keep their native pixel scale. The page fits the whole canvas proportionally into the available game window, with room for menus and browser chrome. The Family Room is the pilot. Its fireplace, window, shelf and foreground furniture provide recognizable checks for perspective, interaction and occlusion. [Family Room pilot and rollout](https://github.com/PetzReframed/Reframed/issues/42) · [Stock rooms](rooms.md)

## Artwork and geometry

Measure the original room surface and record its integer origin in the new canvas. For example, a centred 1024 × 768 image starts at (448, 156). Capture the empty room and extract individual prop layers using locally supplied assets. Generate the margins offline and composite the exact original pixels back over the centre. Match horizon, lighting, texture scale and perspective across each seam. Lighting and weather variants must share geometry.

A room manifest describes the canvas, original origin, art layers, variants, floor depth, obstacles, foreground masks, valid landing points and offscreen boundaries. Author each reachable margin and mark decorative regions. Keep spawns, exits and scripted interactions at their original coordinates. Apply the same translation to drawing, depth sorting, collision, Case and prop hit testing, pet name tags, pointer input and photography. Store extended-only positions in versioned room state with a valid landing position for a return to Classic.

## Player controls and delivery

The proposed General Options setting has three values. **Classic** uses the original room. **Extended** loads the approved extended package for that room. **Automatic** chooses an approved extended room on desktop and the classic room on phones, accounting for available space, zoom and window resizing. Missing or failed packages fall back to the classic layout. Custom Editor playscenes retain their declared coordinates.

Version the art and geometry together as content-addressed game assets. Load the active room and required variant, and release superseded decoded layers. One 1920 × 1080 RGBA layer uses about 7.9 MiB before intermediate canvases. Review the daytime art preview before producing other rooms. A playable room also needs seam-crossing tests for pets and toys, occlusion, photography, save/reload and layout changes in both runtimes. Compare frame times, simulation ticks, peak memory and room-switch latency with Classic at 20, 40 and 60 FPS. An authored fixture can exercise the transforms and collision in PR tests. Original artwork and fidelity reviews use the local installation.

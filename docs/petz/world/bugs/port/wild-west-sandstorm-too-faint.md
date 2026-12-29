# Wild West sandstorms were too faint to notice

Active sandstorms in the Wild West were barely perceptible, especially in
widescreen playrooms and over the sunlit dirt street.

## Cause and correction

The initial [sandstorm controller](../../../../../web/petz/native-sandstorm.js)
used `96` short streaks and `10` small (`220–240` by `80–90` pixel) dust ellipses
that all spawned offscreen and blended one flat daytime color (`RGB(202, 168, 108)`)
at low opacity. Across a `1920 × 1080` widescreen room, fewer than 5% of pixels
changed at all and fewer than 1% changed by ten or more channel levels. The blue
sky stayed clear, the dust tone nearly matched the daytime ground and wood, and
nighttime storms appeared only as a few isolated yellow ovals.

The controller now shades a room-wide drifting sand veil with `16` broad
wind-stretched gusts (`560–1040` by `150–280` pixels) evaluated on a 32-pixel
horizontal grid through the existing WebAssembly `shadeWeatherFogRect` SIMD and
scalar kernels (with a byte-identical JavaScript fallback). Over that veil it
draws up to `640` interleaved blowing sand grains, wind streaks and feathered
sand ribbons, scaled to the visible room area and mixed between bright sunlit
sand and darker desert grit so particles contrast against sky, wood and dirt
alike. Nighttime rooms switch to a moonlit desert dust and sand palette. Storms
spawn across the room width so the one-second fade-in fills the scene immediately,
fade out smoothly at the end of a natural storm, and report a single room dirty
rectangle instead of hundreds of overlapping particle rectangles.

## Verification

The [sandstorm component tests](../../../../../tests/petz/native-sandstorm.test.mjs)
check fixed pool sizes, single-seed RNG isolation, room-wide veil coverage and
particle contrast across Classic and Widescreen daytime and nighttime Wild West
palettes, byte-for-byte parity across WebAssembly SIMD, scalar WebAssembly and
JavaScript fallback paths on top-down and bottom-up surfaces, single-rectangle
dirty restoration, resize clipping and storm shutdown cleanup. Browser gameplay
acceptance remains separate from these component checks.

# Fog clipped under room fixtures and drew behind pets and toys

[Weather](../../weather.md#rare-weather)

Outdoor fog and thunderstorm shading previously ran on restored background
rectangles before foreground drawing and re-shaded only a small fixed list of
scenery sprites. Room fixtures outside that list, including Back Yard foliage,
doors, Adoption Center facades and signposts, and Beach ocean waves, painted
unshaded opaque pixels over the mist so the fog clipped beneath them and left a
bright halo behind their edges, while pets and toys stood completely in front
of the fog.

[Frame publication](../../../../../web/petz/native-world-frame-publication.js)
and the [rare-weather shader](../../../../../web/petz/native-rare-weather-drawing.js)
now apply fog and storm lighting as a front pass across disjoint dirty
rectangles after room fixtures, ants, toys and pets are drawn and after
[Case control occlusion](../../../../../web/petz/browser-case-controls.js) is
measured. When smooth presentation is active, an unshaded mirror supplies clean
underlays to [motion and Ballz pose composition](../../../../../web/petz/browser-frame-motion.js),
which applies the matching RGBA front weather pass to each presented phase.

The [rare-weather](../../../../../tests/petz/native-rare-weather.test.mjs),
[frame-publication](../../../../../tests/petz/native-world-frame-publication.test.mjs)
and [weather-kernel](../../../../../tests/petz/perf-phase5-weather-and-publication.test.mjs)
tests check front-layer ordering, non-compounding dirty regions, Case control
composition order and byte-exact parity between 24-bit composition and
intermediate RGBA presentation phases.

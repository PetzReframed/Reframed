# Wild West sandstorms drew behind saloon doors, the pump, tumbleweeds and pets

[Weather](../../weather.md#wild-west-sandstorms)

Wild West sandstorms previously shaded restored background rectangles before
actor and tumbleweed drawing. Room fixtures (the saloon doors, Wanted Poster,
pump, handle, trough and Bird Feeder), rolling sandstorm tumbleweeds, toys and
pets painted unshaded opaque pixels on top of the dust veil and erased blowing
sand streaks beneath their silhouettes.

[Frame publication](../../../../../web/petz/native-world-frame-publication.js),
the [sandstorm controller](../../../../../web/petz/native-sandstorm.js) and the
[sandstorm front shader](../../../../../web/petz/native-sandstorm-drawing.js)
now draw tumbleweeds among the actors on clean pixels, measure
[Case control occlusion](../../../../../web/petz/browser-case-controls.js), and
then apply the drifting sand veil, wind-stretched gusts and blowing sand
particles as a front pass across disjoint composed dirty rectangles. When smooth
presentation is active, an unshaded composition mirror supplies clean underlays
to [motion and Ballz pose composition](../../../../../web/petz/browser-frame-motion.js),
which applies the matching RGBA front sandstorm pass to each presented phase.

## Verification

The [sandstorm](../../../../../tests/petz/native-sandstorm.test.mjs) and
[frame-publication](../../../../../tests/petz/native-world-frame-publication.test.mjs)
tests check front-layer ordering after actors, tumbleweeds and Case controls,
non-compounding disjoint dirty regions, and byte-exact parity between 24-bit
composition and intermediate RGBA presentation phases across moving props and
interpolated pet poses.

# Thick outlines formed spikes on Petz Player labels

At 2 or 3 pixels, the outline around a [pet name or credit](../../petz-player.md#pet-label) could
extend well past the tips of letters such as W and V. The browser's CSS text stroke joined the
edges at sharp angles with long miters.

The [player](../../../../../web/petz/player/frame.js) draws the outline with unblurred text shadows.
It includes each whole-pixel offset whose distance from the letter rounds to the selected width
or less. Thicker outlines get extra space between lines.

The [Node tests](../../../../../tests/petz/petz-player.test.mjs) check the shadow offsets at each
width. Browser samples showed the corrected outline without the spikes.

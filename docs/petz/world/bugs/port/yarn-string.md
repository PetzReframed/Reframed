# The Yarn Ball string was compressed or missing

[Toy modules](../../toys.md#bugs)

The strand used byte offsets for horizontal movement on a surface with
three bytes per pixel. It started left of the ball, covered only a third of
the horizontal distance and wrote palette numbers into color channels.
The clip check also rejected draws in the left extension of a wide room.

The Catz II Yarn Ball uses ten motion samples, alternating bends and a
length limit of 300 measured in horizontal and vertical steps. Its draw
routine places four neighboring palette indices at each step (Italian
`Gomitolo di lana.toy`, RVAs `1765`, `1784` and `1ab0` through `1d47`).
The [movement history](../../../../../web/petz/native-adoption-ball-update.js)
already supplies those samples. The [renderer](../../../../../web/petz/native-yarn-drawing.js)
now steps in pixels, looks up each color on a 24-bit surface and clips
against the surface origin. The ball is drawn over the strand.

The [rendering tests](../../../../../tests/petz/native-yarn-drawing.test.mjs)
cover indexed and true-color output, both bends, edge clipping and the
offset of a widescreen surface.

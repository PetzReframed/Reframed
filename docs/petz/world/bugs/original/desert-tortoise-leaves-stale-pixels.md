# Desert Tortoise leaves stale pixels when changing direction

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Desert Tortoise switches its directional film without publishing new bounds, so picking it up and releasing it leaves pieces of the previous direction on screen. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Picking up and releasing the Desert Tortoise can leave pieces of its previous
facing direction on screen. The original `Desert Tortoise.toy` state-change
routine (`1000186d..100018a9`) switches the active directional film and resets
its queue before handling states 6 and 7. Those branches return without
queuing another frame (`100018b4..10001ade`, `10001ab6`). An empty film step
returns false, so the usual bounds update and dirty notification never run.
The incoming film can therefore draw over pixels belonging to the old film
without clearing its whole previous footprint. A WORKER pickup/release
reproduction retains the overlapping shapes in the raw native output bitmap,
not only in an interpolated browser frame.

`native-desert-tortoise.js` reconciles the incoming current frame's size
around the actor's existing center and calls native `SetDrawRect` (`+2c`) when
the film identity changes. That registers the geometry and damage before the
unchanged Reset/Step sequence continues. Selecting the same film adds no
extra dirty notification. The correction adds no RNG calls, animation steps
or invented animation groups, and changes no original assets or saved-pet
formats.

`tests/petz/native-desert-tortoise-rendering-original.test.mjs` covers the original
film geometry and directional-change rendering path; the state tests and
`tests/petz/test_native_desert_tortoise.py` cover the transition and source evidence.
The focused suite passes 35 tests, and six original-source checks pass. The
resource regression covers resting, held and released states in both directions,
including equal-size images and differing dimensions. Isolated pre-fix code
fails on stale dimensions and missing redraw notification. Independent
full-frame decoding matches all 246 original frames through both raster paths;
that comparison alone does not test damage restoration. See the
[browser verification](../../../testing/rooms-circus-and-wild-west.md#desert-tortoise-directional-redraw).

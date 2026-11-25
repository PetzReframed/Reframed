# Legacy Easter Basket descends when its Egg is taken

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Petz 4 Easter Basket replays its dropped animation when it refills itself after its Egg is taken, which moves its drawing origin nine pixels down at every refill. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Petz 4 Easter Basket refills itself after its Egg is removed.
Its refill body calls SetUsed with the Basket itself as the source. The
original film has no UsedA group, so this schedules a release and replays
DroppedA followed by RestingA. Original Toy release 4e6480 resets playback
with zero; Filmstrip Update 461920 initially preserves the rectangle centre.
RestingA frame 25 spans y=310..435 (integer centre 372), while DroppedA
frame 0 spans y=300..426 (centre 363). This moves the drawing origin down
nine pixels; later frames retain that changed origin. Repeated refills
therefore move the resting Basket down again. This is a confirmed defect
in the original legacy module/shared Petz 4 playback path.

Reframed preserves the drawing origin only for an Easter Basket release
whose previous source is the Basket itself. It still runs the original
release notification and complete DroppedA/RestingA sequence. Ordinary
cursor and pet drops, other toys, Egg replenishment and save formats keep
their existing behavior. The change is in `native-toy-update-virtuals.js` and
`native-toy-pickup.js`.

The three checks in `tests/petz/native-legacy-easter-refill-position.test.mjs`
use the original converted film and actual playback: ordinary release
retains the nine-pixel centre adjustment, three self-refill sequences
retain the same resting rectangle, and routing distinguishes Basket self,
cursor, pet and another toy. `tests/petz/test_native_legacy_easter.py` pins the
original reset/release/playback bodies and the exact source frame groups.

Both final browser runs pass ten stable egg extractions: three each at
20/40/60 presentation settings and one after reload from the observed
settled baseline. Both retain DroppedA-to-RestingA playback and steady native drawing
origins, report no runtime errors or source changes, and finish strict Close
with all tracked owners at zero. These settings are not measured
frame-rate results. Those refill checks predate the separate
[restored-position correction](easter-basket-shifts-when-restored.md).

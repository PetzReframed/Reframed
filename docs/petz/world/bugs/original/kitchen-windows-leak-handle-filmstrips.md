# Kitchen windows leak their auxiliary handle filmstrips

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Kitchen windows and tap handles never release their two handle filmstrips, so every Kitchen visit leaks them. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Kitchen Window class allocates three filmstrips during
`InitWind` (`Kitchen.env`, `0x10001340..0x100015d2`): the primary picture at
`+0x3c24` and two handle pictures at `+0x3c64` and `+0x3c68`. Both ordinary
windows and the tap-handle actors use this class. Its deleting wrapper
`0x10001240..0x1000126a` and destructor `0x10001270..0x10001331` never release
the auxiliary pictures. The inherited Alpo destructor
`0x4a6bf0..0x4a6dd5` releases only the primary filmstrip. Leaving the Kitchen
therefore loses the two additional filmstrip owners per Window-class actor,
including their playback allocations.

This omission is confirmed in the original `Kitchen.env` with SHA-256
`809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2`.
The [source regression](../../../../../tests/petz/test_native_kitchen_props.py)
pins all three allocations and owner stores, both complete derived destruction
bodies, and the complete base destructor. Reproducing that teardown after three
Kitchen visits retained 96 allocations totaling 37,248 bytes: 24 leaked strips
with their playback owners. This allocation measurement comes from the port's
original-behavior reproduction, not a memory profiler attached to the original
executable.

[Kitchen prop destruction](../../../../../web/petz/native-kitchen-props.js)
releases the two Window-owned handle films before the base destructor,
including when writing the saved window option raises a native exception.
The Sink's handle fields are borrowed actor pointers and are not freed by this
correction.

[Loaded-owner regressions](../../../../../tests/petz/native-kitchen-props.test.mjs)
cover ordinary windows, tap handles, native option-write failure, and the Sink's
borrowed handles. Successful destruction followed by shared film-cache teardown
leaves no allocations. The native failure path retains only the caller-owned
actor storage. The focused module passes 21 tests, and the original Kitchen prop
source checks pass eight. Production main-thread and worker runs also complete
normal Close after three Kitchen visits with zero remaining heap allocations,
automatic frames, graphics owners, audio owners, windows and watchers.
[Fresh-page room restoration](../../room-contents.md#kitchen-cabinet-stock-is-live-nested-content)
has separate inventory and option-ID checks. The change affects resource
lifetime only; saved window options, gameplay,
and `.pet`, `.dog` and `.cat` layouts are unchanged.

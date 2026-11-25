# The Unicorn can enter a room without visible or clickable geometry

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Unicorn can enter the Fantasy Castle with a zero-size rectangle, because its removal callback leaves its main film without a frame, so it is neither visible nor clickable. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Unicorn can spawn in Fantasy Castle with a zero-size world
rectangle. Its removal callback (`1000169c..100016bb`) resets the main
filmstrip but selects `AwayA` only on the separate Toy Case filmstrip.
Initial registration (`4cdca0`) puts the toy in Crib; `Host::InitFillToyz`
(`4c0a80`) moves it to the Castle and reaches this unheld removal path.
The inherited refresh (`4a7f70`) cannot recover its bounds because an empty
Filmstrip queue returns false (`43609e`) without publishing geometry.
The original resources contain valid resting frames.

[`native-toy-ragdoll.js`](../../../../../web/petz/native-toy-ragdoll.js)
retains the original main reset and Case selection, then queues
`unicornReststill` on the main strip. This explicitly chooses orientation A
after unheld removal, including for a previously B-oriented toy. It is a
correction, not a recovered original initialization call. Pickup and actual
randomized A/B drops remain unchanged, and no random draw is added.
Original pet, breed and checkpoint formats are unchanged.

`tests/petz/test_native_unicorn_world_geometry.py` pins the original defective
instructions and empty-playback result. The original-resource regression in
`tests/petz/native-unicorn-world-geometry.test.mjs` first failed on zero-size world
geometry. It now verifies visible/effective grab bounds, the original eight
initialization draws, retained Away frames, explicit B-to-A removal and module
retirement. A passive browser trace also observed the same actor leaving the
removal callback with an empty main queue and five Away frames.

Both browser runtimes pass public pickup, Basket containment, room exit and
re-entry, exact recorded parent/child save fields after refresh, and zero-owner
Close. See [Castle checks](../../../testing/rooms-castle-and-haunted-mansion.md#castle-unicorn-geometry-and-basket-retention)
for evidence and remaining scope.

## The Unicorn forgets its resting pose when it leaves a host

*Verified for the code; the on-screen effect is inferred.* `ToySprite`'s
removal (`4ebe10`) restarts a toy's main filmstrip on its resting group when
the toy leaves a host without being held. The Scarecrow Ragdoll keeps that
behaviour with its own `ScarecrowRestingStill`. The Unicorn's `+200`
(`100015c0`) instead resets the main filmstrip and pushes `AwayA` on its Case
filmstrip (`+3c60`), ignoring the resting-group argument. Its main animation
is therefore left without a group after such a removal. The Unicorn's `+40`
also writes its draw rectangle directly instead of through `+2c`. A Unicorn
moved that way does not set the moved flag or clear its grab rectangle, unlike
the Scarecrow Ragdoll. See
[Scarecrow Ragdoll and Unicorn](../../toys.md#scarecrow-ragdoll-and-unicorn).

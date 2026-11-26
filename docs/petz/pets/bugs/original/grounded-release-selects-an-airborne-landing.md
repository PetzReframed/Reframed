# Grounded releases can select an airborne landing sequence

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original State10 decides whether a released pet is near the ground by its distance from the bottom of the screen instead of the room's floor, so a pet released on a high floor can take the long airborne landing. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original State10 landing selection uses distance from the screen bottom
instead of the room's floor boundary to decide whether a release is near the
ground. At `509d97`–`509db3`, it compares shell bottom minus relative center Y
with four times pet height (`+3e08`). The guard at `509fce`–`509fd0` therefore
permits the feet-landing action `0x7e` (`50a0c9`) at valid upper-floor positions.
In the Kitchen example, bottom 718 and height 70 put that cutoff at y438,
although the floor begins at y352. A release centered at y434 is already on
valid floor but can still select the longer landing.

The original DOG script maps this feet landing to action 1220, which plays
1076 (frames 10874–10890), then optionally 496. Its frame sequence can carry the
body well below its release depth. A Kitchen trace preserves the corrected
scruff release position yet still shows a 339-pixel descent to the first
settled state, establishing a separate cause from the cursor-release jump.

`web/petz/native-pet-state10.js` now treats a release as grounded when its existing
above-floor distance is zero or negative, as well as when the original
screen-bottom test succeeds. This keeps the high-fall action `0x84`, shelf
handling and feet-landing choices above the floor boundary. Pet save formats,
genomes and original `.pet`, `.dog` and `.cat` compatibility are unchanged.

The grounded-release regression failed before this correction. The focused
State9, State10, Alpo grabbed and dropped-pillow suites now pass 31 tests;
`tests/petz/test_native_pet_state10.py` passes two read-only checks of the original
screen-bottom guard and DOG landing script. Deterministic WORKER Kitchen
red/green checks pass for the exact pig and bunny saves at 60 FPS: the old
guard selects `0x7e` and fails both upper releases, while the correction selects
`0x7d` and passes both upper and lower releases. The shared floor calculation
applies across rooms; browser coverage establishes Family Room release alignment
and Kitchen grounded selection, not an all-rooms sweep. See
[grounded landing checks](../../../testing/goals-plans-and-states.md#grounded-landing-selection).

# Releasing a pet shifts its body before choosing the landing

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When the player releases a pet held by the scruff, the original State9 skips the alignment of the scruff ball to the cursor, so the landing is chosen for a body that has jumped toward the cursor. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A pet held by the scruff can jump toward the cursor when released. That changes
its apparent height and can select a longer landing animation, especially for
Pig and Bunny bodies with a large distance between the scruff and body center.
The result is an unexpectedly long drop from an otherwise valid floor position.

The original Pet update calls Alpo update at `4d2db1`, before the pet state
machine at `4d31ce`. While the cursor still owns the pet, Alpo calls grabbed
update (`+1a0`, `4a7691`); with byte `+3bac` set, that update places the hold
point at the cursor through `+40` (`4a77cc`). State9 normally corrects this by
aligning mapped scruff ball 2 to the cursor (`508d65`–`508e48`). Its button-up
branch at `508436` instead jumps to `508e4d`, bypassing that correction before
resetting scripts and entering State10 at `508e69`. The landing checks therefore
see the temporary grabbed position instead of the visible scruff-held position.

`web/petz/native-pet-state9.js` now performs the existing scruff alignment on ordinary
cursor release before those resets and State10 entry. Forced releases and drops
from another pet retain their existing paths. No RNG calls are added, and pet
save formats, genomes and original `.pet`, `.dog` and `.cat` compatibility are
unchanged.

`tests/petz/native-pet-state9.test.mjs` checks the restored rectangle at State10 entry,
forced and carried release geometry, and zero added RNG draws.
`tests/petz/test_native_pet_state9.py` pins the original update ordering, grabbed
cursor positioning and release branch that skips scruff alignment; all four
original-byte checks pass. See [scruff release checks](../../../testing/goals-plans-and-states.md#scruff-release-position)
for runtime acceptance evidence.

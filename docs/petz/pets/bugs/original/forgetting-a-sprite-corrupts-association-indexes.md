# Forgetting a sprite corrupts association indexes

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When a peer's sprite-specific associations move to the anonymous key, the original adds two pool indexes and writes the sum at the wrong position, which corrupts the association index list. This page gives the evidence in the original program, the port's correction and the checks that verify it.

`Personality::ForgetAboutSprite` (`52fac0..52fb4b`) calls
`AssociationMatrix::DeleteSpriteKey` (`531d40..53206f`) when a peer departure
requires its sprite-specific associations to move to the anonymous key. If the
anonymous key already has an association for the same goal category, the
original merge at `531f9a..531fb1` adds the two **pool indexes**, then writes that
sum into the anonymous index list at the **category position**. The matched
association position and its stored value are different data. This can replace
an unrelated association, duplicate another index or produce an index beyond
the value pool.

The original saved test male cat provides a concrete case. Its anonymous index list is
`[4, 5, 8, 11, 14, 17, 20]`. Removing sprite key 1001, whose associations use indexes
6 and 15, makes the original instruction sequence produce
`[11, 5, 8, 11, 29, 17, 20]`. Index 29 exceeds the save's 26-value pool. This result
is reproduced from the original saved data and pinned executable instructions;
it is not a claim that the Windows game was run under instrumentation.

[Peer departure rewriting](../../../../../web/petz/native-personality-peer-departure.js)
preserves the anonymous index list and combines the values addressed by the
matched indexes. It uses the original reinforcement routine's signed 32-bit
addition and bounds of -100 to 100. Existing timestamps remain unchanged. The
unmatched-category path still adopts the original index; UUID/short-identifier
matching, row ordering, ownership, source retirement and compaction retain their
native behavior. This is a correction to the merge, not a replacement of the
association matrix.

[Focused regressions](../../../../../tests/petz/native-personality-peer-departure.test.mjs)
reproduce the original index arithmetic and check the corrected values, bounds,
unchanged indexes/timestamps, missing anonymous rows, overlapping compaction
and exception ownership. [Executable checks](../../../../../tests/petz/test_native_personality_peer_departure.py)
pin both complete bodies, the erroneous merge, its unwind table and the existing
reinforcement bounds. The
[original-save regression](../../../../../tests/petz/native-personality-peer-forgetting-original.test.mjs)
removes the actual key 1001 from the male cat's save, preserves other identities/categories
and timestamps, and verifies the corrected 59,118-byte save through independent
native readback and the editor checks. Actor teardown passes and the source file
remains unchanged.

The `.pet`, `.dog` and `.cat` layouts do not change. This prevents corruption
from this operation; it does not repair files already damaged by the original
merge or establish complete autonomous peer-departure coverage.

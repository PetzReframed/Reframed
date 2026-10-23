# Original Petz 5 bug fixes

[Documentation](README.md) | [Completion plan](completion-plan.md) | [Testing](testing.md)

This record covers implemented corrections to confirmed defects in the original
Petz 5 game. Each entry includes:

- The original bug, its trigger and supporting evidence.
- The changed behavior and why it corrects the bug.
- The affected code and regression tests.
- Any effect on gameplay or original `.pet`, `.dog` and `.cat` compatibility.

## Automatic nesting and put-to-bed searches use an empty candidate list

The original `nesting` and `putToBed` filters reject automatic nest acquisition
even when a qualifying scene object exists. This occurs in search mode 3 when the pet has an
attached partner, the shell permits the behavior, and the first target is absent.
An explicitly supplied qualifying nest follows a separate path.

In the original executable, `0x543f20..0x5443fc` constructs the predicate
`adjective 0 == 6`, `adjective 23 >= 75`, `adjective 8 >= 75`, then allocates an
empty candidate vector. At `0x544191..0x5441a0`, it passes that vector directly to
Pet virtual `+0x8e0` without populating it. The selector at
`0x57d8b0..0x57d916` returns null for a zero count, and the filter rejects the
result. Full-body binary checks and a regression of that empty-vector call
establish the failure; no inference about rendered animation is required.
The `putToBed` filter at `0x547450..0x547963` repeats the omission: its call at
`0x5476f5..0x547704` passes an empty vector to the same selector.

[The nesting filter](../web/native-goal-nesting-filter.js) and
[put-to-bed filter](../web/native-goal-put-to-bed-filter.js) fill the candidate
vector with the existing native scene query before calling
[the original selector](../web/native-pet-nesting-target.js). It uses the
original predicate and recursive scene traversal, consistent with other native
scene-target searches. The selector retains its ordered ownership and target
eligibility checks. Reference ownership, partner lookup, priority and the
physiology gate retain their original behavior. Put-to-bed selection also retains
its infant-partner requirement, priority 98 and weight 100.

[Filter regressions](../tests/native-goal-nesting-filter.test.mjs) exercise the
original empty-list failure and corrected acquisition using actual shared-heap
scene traversal, predicate evaluation and selection. They also cover unsuitable
and unavailable objects, an empty scene, explicit targets and exception cleanup.
[Selector regressions](../tests/native-pet-nesting-target.test.mjs) check ordered
rejection and live vector changes. Original evidence is pinned in the
[filter](../tests/test_native_goal_nesting_filter.py) and
[selector](../tests/test_native_pet_nesting_target.py) source tests.
[Put-to-bed regressions](../tests/native-goal-put-to-bed-filter.test.mjs) cover the
same original failure and repaired scene query, together with partner identity,
infant eligibility, supplied references and cleanup. Its
[full-body source check](../tests/test_native_goal_put_to_bed_filter.py) pins the
original filter and descriptor.

The corrections enable eligible automatic nesting and put-to-bed requests.
Complete action execution remains an integration dependency. No `.pet`, `.dog` or `.cat`
layout changes are involved.

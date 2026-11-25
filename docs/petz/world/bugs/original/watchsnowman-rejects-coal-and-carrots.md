# WatchSnowman rejects both coal and carrots

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Snow Scene `WatchSnowman` goal requires its target to be coal and carrot at once, so it rejects both. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Snow Scene `WatchSnowman` goal rejects ordinary coal and carrot
objects before the pet can respond to a decoration event. Its filter at
`0x10004620..0x1000485a` calls the same captured target's adjective virtual
`+0x18c(2)` twice. The first result must equal 46 (coal), and the second must
also equal 47 (carrot). Both comparisons branch to rejection on inequality
(`0x10004749` and `0x1000475e`). A stable stored adjective cannot satisfy both.
The [original-source regression](../../../../../tests/petz/test_native_snow_scene_watch_snowman.py)
pins the complete filter, descriptor, and contradictory instruction sequence.

[The corrected filter](../../../../../web/petz/native-snow-scene-watch-snowman.js)
reads the target adjective once and accepts either 46 or 47. Other target types
remain ineligible. Pet eligibility, event 13, target accessibility, reference
ownership, priority 99 and weight 50 retain their original behavior. This is
an intentional correction to the original target predicate.

[Regressions](../../../../../tests/petz/native-snow-scene-watch-snowman.test.mjs)
cover stable coal and carrot values, rejection of other types, reference
cleanup, native failure, the two execution stages and a suspended goal retry.
An integration case constructs the canonical Carrot actor, sets its native
adjective cell, registers and reads back the real descriptor, then runs the
shared candidate filter and goal dispatcher. The plan receives the actual
Carrot reference. Eight component/integration cases and three original-source
checks pass. Natural selection and completed animation in a playable Snow Scene
remain unverified. No `.pet`, `.dog` or `.cat` layout changes are involved.

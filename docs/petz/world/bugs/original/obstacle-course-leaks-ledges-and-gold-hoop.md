# The obstacle course leaks its ledges and its Gold Hoop

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original obstacle course removes its bridge and Pause Table ledges and its Gold Hoop from the room without deleting them, so every game played leaks them. This page gives the evidence in the original program, the port's correction and the checks that verify it.

When an obstacle is deleted (passed, or at the end of the game), the bridge
(`582e70`) and the Pause Table (`585f50`) remove their ledge from the Area
(`Area::RemoveLedge`) but never delete it, and the hoop (`5859c0`) removes its
Gold Hoop from the Area (`Host::RemAlpo`) but never deletes it. The toy stays
registered with Oberon but hosted nowhere, so not even closing the game frees
it (`Oberon::KillOberon` deletes only the Areas and what they host). Every
hoop played loses a whole toy (about 1.2 MB with its strip in the port); every
bridge or table loses a ledge.

The original also detaches a held Gold Hoop. `Host::RemAlpo`
(`4c21c0..4c22c1`) clears the toy's actual parent reference even when it is not
found in the supplied Area's vector. Cursor pickup leaves the toy owned by
the Area; a pet carrying it transfers it to the pet's Host. The earlier port
correction skipped deletion for a held toy but still removed its parent,
leaving this original leak unfixed.

[The children](../../../../../web/petz/native-mini-game-obstacle-course-children.js)
preserve a held Gold Hoop's existing scene owner and clear only the
course's borrowed pointer. An unheld Hoop is removed and deleted as before.
Normal scene ownership handles a held toy's later release and cleanup.
Removed bridge and table ledges remain until process exit because a pet's
`+367c` may still point at one.

The original destructor and the complete 258-byte `RemAlpo` body, including
its not-found branch and unconditional parent clearing, are pinned in
`tests/petz/test_native_obstacle_course.py`. A held-toy lifetime regression in
`tests/petz/native-mini-game-obstacle-course-original.test.mjs` failed before the
change: course retirement called Area removal while leaving the toy alive.
It passes before the fixture's fallback clean-up can hide that orphan.

A reproduction through the page on the main runtime confirmed that the
cursor-held Hoop changed from Area-owned to parentless at quit and remained
allocated after native Close; the inventory it left included 94 heap
allocations, one global allocation and one mixer. With the correction the same check
preserves the toy's
Area parent through held quit and release, then verifies that native
Close frees it with all tracked owner counters and the allocation inventory at zero.
The full guided course on the worker runtime also passes, saves and reloads
its native win, and closes both instances with all tracked counters zero.
This is bounded coverage with real input, not a claim about every pet
or course sequence. See [the course checks](../../../testing/mini-games-and-hosts.md#the-obstacle-course).

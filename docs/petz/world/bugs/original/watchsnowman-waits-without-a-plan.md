# WatchSnowman waits without a plan

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

After a pet has walked up to a decorated snowman, the Snow Scene's `WatchSnowman` goal can be left with no plan and nothing that ends it, so the pet stands and stares until the player picks it up. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original never reaches this code, because its filter rejects every decoration
([WatchSnowman rejects both coal and carrots](watchsnowman-rejects-coal-and-carrots.md)). The port corrects that
filter, so the goal runs and its second step shows.

The goal's Execute routine (`0x10004860..0x10004989` of the Snow Scene module) has two steps. The first sets Plan 34,
which walks the pet to the decoration. When that plan succeeds, Execute moves to its second step, resets the goal's
status and runs the pet's `UpdateGoals` (`51b520`), which starts the goal's plan over with plan ID -1 and calls
Execute again. The second step marks the goal temporary (`+138`), turns the pet's gaze to the decoration (`+6c0`) and
draws a random number. Below 50 of 100 it sets Plan 53 with action 461, a bounded reaction that finishes the goal.
Otherwise it jumps to the routine's end (`jge 0x10004983` at `0x10004903`) and writes neither a plan nor a status.

From then on nothing changes. `UpdateGoals` marks the goal as running and no longer calls Execute. `UpdatePlan`
(`51cbd0`) runs every update with plan -1, which `DispatchPlan` (`50c160`) ignores. No plan body reports success or
failure, and there is no time limit. The goal has priority 99. It ends only when a goal of priority 99 or 100
replaces it, when the pet is petted, or when the pet is picked up and put down.

[The port's routine](../../../../../web/petz/native-snow-scene-watch-snowman.js) finishes the goal (status 5) where
the original returns without a plan. The gaze, the random draw and Plan 53 are unchanged, so a pet still looks at the
decoration and reacts in half the cases. This is a correction of the port to a path the original cannot reach.

Covered by `tests/petz/native-snow-scene-watch-snowman-no-plan.test.mjs`, which drives the port's goal manager: on a
draw that selects no plan the goal is gone within the update, where before it still held its slot after 1,200
updates, and on the other draw Plan 53 runs and finishes the goal. Verification limits: the routine was compared with
the original's bytes by reading. The reaction was not watched in a browser, and which pose the pet holds while it
waits was not established.

# Distractions during standing practice

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby could glance at a nearby toy or start chatting while trying to stand or walk. The goal manager restores automatic speech and look mode 2 on a change of step. The [standing plan](../../../../web/babyz/entry-playback.mjs) used to leave those settings in place.

**Original behavior.** Before choosing a step, `BabyPlanTryToStandAndWalk::Execute` turns automatic talking off and sets look mode 1 (`0x57983a–0x579854`). This keeps `HandleVocalization` from counting down the wait for spontaneous speech (`0x43439a–0x4343c6`). The automatic glance at the end of `HandleSocialAwareness` needs mode 2 (`0x58003d–0x580046`).

**Port fix.** Plan 42 now sets both values each time it runs. During [standing practice](../../autonomous-play.md#standing-practice) the baby can still look at the player and call out while balancing. The plan leaves queued sounds alone.

The [goal manager check](../../../../tests/babyz/goal-manager.test.mjs) checks the settings on standing, walking and a retry after falling. The [installation comparison](../../../../tests/babyz/test_installed_locomotion.py) follows both calls before the original plan's step table.

# The baby was drawn back to front

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The room pose drew the baby's balls from the nearest to the deepest, so the back of the head covered the face. This page gives the failure, its cause, the fix and the check that verifies it.

The playable Nursery and the `--room-pose` preview showed the baby from behind. The rear balls of the head covered the eyes, nose and mouth, and pressing the baby selected the deepest ball under the pointer.

**Cause.** The room pose sorted the baby's balls by ascending depth. `XBallz::ZOrder` sorts the other way: it swaps neighbours when the later ball is deeper, so the deepest ball comes first, and `DisplayBallzFrame` draws forward through that order (VA `0x48a8d7–0x48a915`, `0x48d136–0x48d16f`). The baby and the toys reach both routines through `ScriptSprite::Draw` (VA `0x5887c8`, `0x67d495`, `0x4dc035`), and the toys already drew their deeper balls first.

**Fix.** The [room pose](../../../../tools/babyz/pose_preview.py) keys each ball by its negated depth, as the toys do, so the shared [room shapes](../../../../tools/babyz/pose_lines.py) draw the deepest ball first and keep ball order for equal depths. The pickup list follows the same order, and the hit test still walks it from the end, so a press selects the nearest ball. [Baby poses, actions and saves](../../poses-and-saves.md#pickup-and-landing) describes the depth order.

**Check.** The authored room-pose checks in [the inventory tests](../../../../tests/babyz/test_nursery_inventory.py) give the deeper of two balls the first place in the drawing and keep the line drawn before it. Run them with `python -m unittest tests.babyz.test_nursery_inventory`. A comparison with the running game is still open.

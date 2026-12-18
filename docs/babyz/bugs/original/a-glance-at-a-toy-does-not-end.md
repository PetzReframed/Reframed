# A glance at a toy does not end

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby glances at a toy near it for one to two seconds and should then look again at what it looked at before, or ahead. A glance at the player ends that way. After a glance at a toy the baby keeps its head turned to the toy until its next glance or until its play turns its head. This page gives the defect, its evidence and why the port keeps it.

**Defect.** `BabySprite::SetDivertedAttentionToSprite` (VA `0x57ed8f`) turns the baby to what it glances at. It keeps the sprite that the baby followed until then, the field at `0x3a74`, and calls `LookAtUser` for the player or `LookAtSprite1` for a toy (`0x57eee3`, `0x57f001`). `LookAtSprite1` writes the toy into that same field, so from then on the baby follows the toy. When the glance has lasted its time, `HandleSocialAwareness` calls the routine with no sprite (`0x57f672`). The routine first clears the diverted sprite at `0x5170` (`0x57f137–0x57f1c6`) and then asks `HasDiversionBeenOverriden` (VA `0x57f3ca`) whether the baby meanwhile turned to something else (`0x57f22b`). That routine answers yes when the baby follows a sprite that is not the diverted one. The diverted sprite is already cleared, so the toy just glanced at counts as something else, and the routine returns without the look back or ahead (`0x57f238–0x57f23a`). A baby that looks at the player follows no sprite, so that glance ends with the look back.

**Why the port keeps it.** The pages play the glance as the original does ([the glance](../../live-drawing.md#the-glance)). A baby that keeps looking at a toy near it looks natural, and its next glance or its next action turns its head again. A baby that glances at the player next returns to the toy after it, as in the original.

**Check.** [`glance.test.mjs`](../../../../tests/babyz/glance.test.mjs) lets a baby glance at an authored toy and checks that no look follows when the drawn time is over. Run it with `node --test tests/babyz/glance.test.mjs`. With `BABYZ_GAME_DIR` set, the [glance comparison](../../../../tests/babyz/test_installed_glance.py) pins the order of the store and the question in the original. Run it with `python -m unittest tests.babyz.test_installed_glance`.

**Limits.** The behaviour was read from the code and not reproduced in the running original game.

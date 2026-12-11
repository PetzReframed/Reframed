# A baby carried away mid-landing stopped playing

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby that the player let go of and carried to another room before its landing ended drew no goal in the room it arrived in. This page gives the failure, its cause, the fix and the check that verifies it.

On the house page the player lifts the baby and lets it go, onto the floor, from high up, into the high chair or into the crib, and moves to another room through the house before the landing's last frame. In the new room the baby appeared with the entry action's last frame and stayed still. It played again only after the player lifted it and let it go once more.

**Cause.** The pickup turns goal processing off, as `BabyStateHeld` does through `SetGoalProcessing` (`0x539ccb`), and the end of the landing or of the drop turns it on again through `ResumeAfterHeld(1)` ([the goal manager](../../autonomous-play.md#the-goal-manager)). Leaving the room cancelled the landing's frames, so that call never came. The arrival deleted every goal and added goal 9, but each update of the goals returned at once while processing was off.

**Fix.** The [playback module](../../../../web/babyz/entry-playback.mjs) turns goal processing on in an arrival, after it deletes the goals, so the update after the baby appears ends goal 9 and draws the next goal ([the prepared house page](../../travel.md#the-prepared-house-page)). In the original, `ResetCharacter` deletes every goal with `DeleteAllGoalsBeyondIndex(-1, 1)` (`0x58e3a1–0x58e3b9`) and does not call the goal manager's `SetGoalProcessing` itself. What the original does with goal processing when a room change cuts a landing short was not traced. The page's rule is that a baby always arrives with goal processing on.

**Check.** A test in [`nursery-entry-playback.test.mjs`](../../../../tests/babyz/nursery-entry-playback.test.mjs) lifts a baby, lets it go, stops it before its landing ends, as leaving the room does, and brings it into another room. The update after the baby appears draws the idle goal. Run it with `node --test tests/babyz/nursery-entry-playback.test.mjs`.

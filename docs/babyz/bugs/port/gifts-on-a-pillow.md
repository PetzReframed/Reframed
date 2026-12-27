# A baby on a pillow missed gifts

An awake baby on a [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow) could greet another baby but could never give or receive a toy there. [Entry playback](../../../../web/babyz/entry-playback.mjs) required both babies to be on the floor when choosing, collecting and delivering a [gift](../../autonomous-play.md#bringing-a-toy-to-a-playmate).

## A visitor brings a toy

A familiar glance can give the baby goal 2 at priority 98 with a playmate and an empty toy slot (`0x5316c9–0x53176e`). A giver on a pillow waits behind goal 18 at priority 99 (`0x5ca8a9`). The choice of a small toy comes when goal 2 starts (`0x543346`). A giver on the floor can already fetch the toy and approach a baby on a pillow.

When the giver names the toy, plan 2 can send event 26 before putting it down (`0x569316–0x569348`). This event passes `AlreadyInvolvedWith` even if the recipient has a greeting waiting for the giver (`0x531254`, `0x5605e1–0x5605eb`). A silent delivery sends no invitation.

## What happens to the sit

Event 26 requires priority below 100, a clear byte at `+0x15f`, an awake baby and no cry (`0x531a7c–0x531ae1`). The pillow goal starts plan 22 with that byte clear (`0x5aa29f`, `0x547851–0x54786f`). If the baby accepts the invitation, `DeleteAllGoalsBeyondIndex(-1, 0)` removes both the sit and any waiting greeting (`0x531ae7–0x531b05`, `0x5accfc`). The baby can [learn the toy's name](../../voice-recognition.md#learning-an-objects-name) and try it at priority 99, then play with the same toy at 98 (`0x531b4f–0x531dcb`). Moving the pillow can no longer interrupt that reply.

[Room tests](../../../../tests/babyz/idle-goal.test.mjs) compare named and silent deliveries with a third baby's greeting waiting. They also cover a seated giver and a recipient lifted before pickup. [Installed comparisons](../../../../tests/babyz/test_installed_event_search.py) check the goal, event and priority instructions. The timing of a delivery on the stock room floor has not been compared with the running game.

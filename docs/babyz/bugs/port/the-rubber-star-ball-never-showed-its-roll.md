# The Rubber Star Ball never showed its roll

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A thrown or dropped Rubber Star Ball slid across the floor showing its resting frame, where the original rolls it through its rolling frames. This page gives the failure, its cause, the fix and the check that verifies it.

On the playable Nursery, the Playroom's room page and the house page, the ball flew, bounced and rolled to a stop with the right motion, but every update of that motion showed `RestingA`. The ball's grabbed, dropped and resting frames show one picture, so the ball never turned.

**Cause.** The ball's update in the original is `Sprite_Ball::RunUpdate`, which pushes one of the rolling groups `UsedA` to `UsedH` by the heading and speed of the ball, one frame in each update ([the roll of the balls](../../toys.md#the-roll-of-the-balls)). The [preparer](../../../../tools/babyz/nursery_browser.py) put only the hand's three groups in the ball's element, and the [movable toy module](../../../../web/babyz/intercom.mjs) played `ToySprite`'s frames alone, so the pages had neither the frames nor the update.

**Fix.** The preparer adds each rolling group that the ball's filmstrip names to the element, and the module plays `Sprite_Ball::RunUpdate` after the motion of each update. The Rubber Duo Ball, which the Playroom's closet gives, rolls the same way.

**Check.** [`ball-roll.test.mjs`](../../../../tests/babyz/ball-roll.test.mjs) throws authored balls across the floor and checks the frame that each update shows, the frames a bounce drops and the frame the ball rests on. Run it with `node --test tests/babyz/ball-roll.test.mjs`. [`test_room_toys.py`](../../../../tests/babyz/test_room_toys.py) checks that the ball's element holds the rolling groups, and the authored closet check in [`check_browser_authored_nursery.py`](../../../../tests/babyz/check_browser_authored_nursery.py) throws a ball in a browser and waits for it to rest on a rolling frame. Run that with `python tests/babyz/check_browser_authored_nursery.py --closets-only`.

# Returning to a sitting pose between quick offers

When a second toy arrived before the baby had settled, the baby could sit back and reach all over again. The house had the grabs and their exits into sitting poses, but lacked three shorter transitions for [another offer](../../toys.md#reaching-for-the-toy).

The original script table lets poses 7 and 9 go straight to pose 35 through actions 590 and 601. Transition 609 then opens the hand for the next reach in pose 30. For a low reach from pose 9, action 359 goes directly to pose 22. [The pose preparer](../../../../tools/babyz/entry_animation.py) includes those transitions and [the action queue](../../../../web/babyz/entry-playback.mjs) can choose the shortest path.

[The installation comparison](../../../../tests/babyz/test_installed_crawl.py) checks the states and all 58 frame numbers with and without music. [The offer test](../../../../tests/babyz/idle-goal.test.mjs) starts a generated baby in each grip and checks the path into the new reach. The timing of consecutive offers in a running original game remains unverified.

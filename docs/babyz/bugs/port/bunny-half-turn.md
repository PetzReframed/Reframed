# The bunny turned too quickly after facing away

A Back Yard bunny turning from −125 toward 50 reaches −128 on the next update. It used to carry a speed of −3 into the next frame. With a fresh start it turns to −125 instead.

`Sprite_Bunny::InitBunnyLnzAndScp` sets the limits of rotation zero to −128 and 128 (`0x622198–0x62220f`). After wrapping the angle, `Fudger::DoFudgeModeAim` clears the speed at either limit (`0x4aed88–0x4aede5`). [The bunny](../../../../web/babyz/bunny.mjs) applies these stops. A turn that crosses the back without landing exactly on a limit keeps its speed. The baby's crawl uses the unrestricted rotation.

[The visitor tests](../../../../tests/babyz/bunny.test.mjs) check both directions. [The original comparison](../../../../tests/babyz/check_original_turns.py) checks repeated changes of heading including turns across the back.

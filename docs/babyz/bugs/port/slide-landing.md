# The slide skipped the baby's landing gestures

A baby riding the [dinosaur slide](../../rooms.md#the-dinosaur-slide) could cheer on the way down and laugh at the end, but the page skipped the gestures in between. It also kept drawing random looks after the baby stopped moving.

In `BabyStateSlideDownSlide::Execute`, the step that takes ball 70 below y 500 sets byte `0x7568` and pushes action 611 or 612 (`0x565314–0x5653a6`). Later updates skip the looks and the movement, then advance the landing script (`0x564fad–0x564fb5`, `0x565163–0x56516b`).

The [animation preparer](../../../../tools/babyz/entry_animation.py) used to pass over a choice between two `playLayeredAction3` commands to reach the next body frame. It now keeps the order of each choice and its scuffle. Each choice gives action 109 or 110 an equal chance and plays it once on [layer 0](../../live-drawing.md#the-layers).

- Action 611 lands sitting. Before frame 6150 the baby draws the gesture, then the scuffle.
- Action 612 lands on the back. The baby draws a gesture before frame 6171. Before frame 6176 it draws a scuffle, then another gesture.

[Entry playback](../../../../web/babyz/entry-playback.mjs) queues a second gesture behind any frames still on the layer. The child's scripts supply both the movement and the recording. For example, CU's first script for action 110 plays sound 335 after two frames and lasts ten frames. If the next gesture takes the first script for 109, sound 188 follows one frame into that script, eleven updates after the landing began.

[Generated rides](../../../../tests/babyz/nursery-crib.test.mjs) check both orders, the 50 percent boundary, the queued sounds and the end of the looks. The [original comparisons](../../../../tests/babyz/test_installed_rooms.py) check the two branches that skip the looks and movement, the positions of the choices, all six CU sound slots for each action and the lengths of the layers. These checks do not compare the ride with the running original game.

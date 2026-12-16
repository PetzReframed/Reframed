# The baby's face never moved

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby drawn in the browser kept the mouth and the brows of its action's frames: the mouth never opened for a spoon or a treat, and the chews, the swallow and the voice moved nothing. The original lays the mouth, the brows and those actions over the frame as layers. This page gives the failure, its cause, the fix and the check that verifies it.

On the prepared Kitchen and in the house page's Kitchen, a seated baby took a spoonful with its mouth shut. It bit, chewed and swallowed with the sounds of each and without a change in its face. In every room a baby that babbled, giggled or cried showed the frames of its action alone.

**Cause.** The pages drew each frame of the baby as its action has it. In the original the baby's sprite has five layered slots, and `XBallz::GetCartesianCoordinates` adds each slot's frame to the frame of the action: every ball moves by how far the slot's frame has it from the slot's reference frame, the move turned by the ball's own frame angles (`XBallz::GenerateDiffFrame`, VA `0x485e48`). The mouth plays on slot 1 and the brows on slot 2, each from a token that `BabySprite::SetAnimLayer` (VA `0x404692`) gives a layer type, and the chews, the swallow and the voice play on slot 0. The [playback](../../../../web/babyz/entry-playback.mjs) counted the frames of a layered action for its sounds and kept no token, and the pages carried none of those frames. [The layers](../../live-drawing.md#the-layers) gives the rules with their addresses.

**Fix.** A page that draws the baby live carries the layers and shows them.

- The [preparer](../../../../tools/babyz/entry_animation.py) follows the scripts of the pose view's layered actions and of the mouth's and the brows' layer types, and [`baby_model.py`](../../../../tools/babyz/baby_model.py) converts each frame they show to the moves it adds. The [pose view](../../../../tools/babyz/pose_preview.py) writes both beside the live frames.
- The playback keeps the mouth's and the brows' tokens with the baby. It asks for the open mouth and the brows of offered food, for the mouth of the bite and for the rest mouth where the original does, gives each token its next script as `BabySprite::PerformAnimLayering` does, and names the layers of each frame on the baby's place.
- [`live-models.mjs`](../../../../web/babyz/live-models.mjs) adds the moves of those layers to a frame before it draws the frame and before it works out the frame's data, and it draws a frame again when its layers change.

[The layers on the pages](../../live-drawing.md#the-layers-on-the-pages) describes the design, what it costs and what the pages still leave out.

**Check.** The authored checks build their own scripts, frames and elements.

- [`face-layers.test.mjs`](../../../../tests/babyz/face-layers.test.mjs) follows the tokens through an intro, a loop and an outro, and the layers that a seated baby's place names through a spoonful, a vocal action and a lift out of the chair. It also adds layers to an authored frame and checks each ball's place, the frame drawn again when its layers change, and a page without layers.
- [`test_face_layers.py`](../../../../tests/babyz/test_face_layers.py) checks the scripts that the preparer follows, the moves of an authored layer frame after the appearance's moves and projections, and the fields that a page carries.

Run them with `node --test tests/babyz/face-layers.test.mjs` and `python -m unittest tests.babyz.test_face_layers`.

With `BABYZ_GAME_DIR` set, [`test_installed_face_layers.py`](../../../../tests/babyz/test_installed_face_layers.py) decodes the instructions cited under [the layers](../../live-drawing.md#the-layers), follows the installed scripts, converts the installed layer frames and checks the layers that the Kitchen's pose view carries. Run it with `python -m unittest tests.babyz.test_installed_face_layers`.

**Limits.** The rules rest on the code and the moves on the installed frames. No picture of the running original's open mouth, chews or brows was compared. On a house page prepared from the reference installation the open mouth and the raised brows of an offered Spoon were seen in Chromium by hand, and no tracked browser check repeats that. A prepared frame is shown without layers. The pages work out no expression, draw no eyelid and step the mouth and the brows in no update while the hand holds the baby ([the layers on the pages](../../live-drawing.md#the-layers-on-the-pages)).

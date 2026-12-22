# A two-button release could leave the petting hand active

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Press beside a baby, stroke the baby with the left button and hold the right
button down. Releasing the left button first sends a pointer move. The browser
waits for the last button before sending a pointer up.

[Hand tracking](../../../../web/babyz/entry-playback.mjs) now ends the bare
stroke on that move. It keeps the last point for the end of the tickle and leaves
a right-button pickup alone. [The pointer check](../../../../tests/babyz/tickling.test.mjs)
also sends the same move from another pointer and checks that the first stroke continues.

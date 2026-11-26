# The hand could return to rest before the hatch response

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The Cat update in the original processes its Brain response at `10c0:2d18`, applies the swallowed Gravitron field at `2d32`, returns the hand toward its resting frame when both buttons are up at `2d60`, then polls nearby Grubs and eyes at `2d87`. The port previously sent the resting-hand request before processing the release response. It also polled food before the Gravitron’s field could read the current creature pose.

The authored playpen replay drops a caught egg with the right button and verifies that response 101 starts hatching before the Cat asks the hand to rest. A separate field component verifies the order of the body pose read, the resting-hand request and the food poll. [Cat update](../../../../web/oddballz/states.js) · [Hatch replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs) · [Field regression](../../../../tests/oddballz/oddballz-magnet-cat.test.mjs)

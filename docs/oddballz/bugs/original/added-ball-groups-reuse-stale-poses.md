# Added-ball groups can reuse stale poses

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The native Oddballz pose-cache key does not include added-ball group geometry. Reusing that key after a group changes can leave a question or exclamation indicator with missing or stale ball positions and sizes in the port. This page separates the recovered native logic from the failure reproduced in the port.

## Cause and evidence

`1030:4e80` compares the first `0x3a` BallState words, or `0x74` bytes, when choosing one of four cached poses. The group setter at `1030:2ac7` changes visibility, offsets and sizes outside those words. Its positive-group mask controls drawing order, not whether the stored pose still describes those groups. A change from 100 to 50 percent also changes geometry without changing that mask.

A reproduction using the current converted Walret model and the end-of-update controllers reused a 68-ball pose after question-mark group 3 became visible and required 87 balls. Reducing an already visible group from 100 to 50 percent also retained its previous geometry. These results establish the port's failure with the inherited key. The original executable was not run, so this is not evidence that an original installation visibly displayed the same malformed marker.

The model's black marker colour is intentional. It does not explain a symbol whose constituent balls have collapsed or whose bounds describe an earlier group state.

## Port correction

The [creature pose cache](../../../../web/oddballz/creature.js) requires both the native BallState comparison and the current added-ball geometry revision before reusing a pose. It retains four cache slots, the native replacement order and the existing treatment of layered animation words. The [group setter](../../../../web/oddballz/ballz.js) retains the native percentage arithmetic and drawing-order behavior.

The creature's rectangle is refreshed with the changed pose while retaining the body's stage anchor. Its old drawn bounds are rebased to the new group geometry before normal frame or glue-ball alignment, and the working state's bounds are refreshed too. When prediction restores a rectangle whose saved group revision differs from the retained geometry, it immediately rebases that rectangle and publishes current bounds in the same update. Growing or hiding an overhead marker therefore changes the sprite bounds without shifting the creature on the floor. The correction changes neither the marker artwork nor its colour.

## Verification limits

Focused regressions passed in [oddballz-indicator-pose.test.mjs](../../../../tests/oddballz/oddballz-indicator-pose.test.mjs), alongside the existing added-group arithmetic and creature-controller checks. The new fixture uses authored marker chains and real controller-driven end-of-update calls. It checks groups 3 and 4 with and without glue, changing percentages through 10, 100, 50 and 0, both with and without a higher group keeping the active ball count unchanged. Cached geometry must equal a fresh pose, the body anchor must stay fixed, and published rectangles and bounds must agree. An unchanged group must still reuse its cached pose.

Prediction regressions also check the corrected rectangle immediately after restoration, before another update can repair it. They cover both marker groups, both glue modes and simultaneous marker and angle changes. The focused group, bounds, model-reload, controller and prediction checks total 57 passing tests.

Twelve native-resolution renders use current converted Walret and Honker models, palettes and textures, both markers, and front, oblique and profile views. Each render follows hidden, 10, 100, 50 and 100 percent controller states through the creature's update path. Cached geometry and final pixels match fresh posing, and the body anchor stays fixed. The complete rendered creatures and marker crops were visually inspected.

These are small component regressions and isolated renderer checks. They do not establish full browser gameplay acceptance or an original-executable visual comparison.

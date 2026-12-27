# Directed wall exploration stopped at idle

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

Brain response 204 enters idle at `1110:2160`. The original idle handler at `10e8:0000` recognizes that response immediately and starts local 15. The creature chooses an exploration point, looks toward it in local 16, then consumes the live response word on entering its first wall action at `10e8:0ac4`. Its learning record retains the response.

The compact playpen previously skipped the entire idle handler when the shelf food and toys were absent. It now runs the directed exploration branch, which needs the creature's walking point. The authored replay assigns response 204 to a Shelf throw, hatches Alder and throws the Shelf with the pointer. It checks the Brain's selection, the first wall action (496 or 307) and the retained learning record. Stock Zott has separate coverage of response 204 after a Transformer shot. [Idle handler](../../../../web/oddballz/idle.js) · [Authored shelf throw](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs) · [Stock Zott](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)

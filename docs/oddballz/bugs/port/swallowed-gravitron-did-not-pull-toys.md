# A swallowed Gravitron did not pull loose toys

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

Swallowing the Gravitron lets a creature pull nearby loose toys toward its body. The port played the swallow and selected the subsequent activity, but only a loose or hand-held Gravitron could move the surrounding toys.

The Cat's per-update call at `10c0:28a9` reaches `10e0:7434` through virtual slot `+224`. It verifies that the Cat owns the Gravitron, measures from body ball 2, and scans the original twelve sprite types. The field reaches strictly less than 400 pixels. It uses each target's coefficient, caps attraction at the body radius, and passes the result to physical push `10c0:6121`. A target held by another owner is skipped. The Gravitron uses sound 70 when the field first finds a target and queues 71 until a 30-update countdown expires. The countdown advances only when the field finds no target.

The install-free regression advances the Cat update with authored body geometry and physical toy owners. It checks motion toward the body, the opposite coefficient, the edge of the field, a held toy, and the sound sequence. [Field implementation](../../../../web/oddballz/swallowed-magnet.js) · [Regression](../../../../tests/oddballz/oddballz-magnet-cat.test.mjs)

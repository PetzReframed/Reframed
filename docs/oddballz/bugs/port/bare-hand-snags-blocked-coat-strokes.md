# A bare-hand snag blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

An Oddballz can hang from the cursor after a whistle. Pressing exposed coat while it aims interrupts the snag before the swing starts. The same press during the hang releases the swing and starts petting. The port skipped both phases.

The Cat update at `10c0:2ddc` admits the cursor target to `+208`. The coat receiver at `10e0:0000` checks exposed coat and asks `1130:06ab` whether the player holds a physical object. A bare cursor passes. Local 10 returns at `10b0:137e` before its normal continuation can start the swing. When petting starts in local 11, the leave handler at `10b0:1480` queues the swing release and stops rotation aim.

Two verified stock Dynaroo replays use the original unforced whistle response. One strokes the exposed coat during aimed action 340 and observes petting before a swing starts. The other moves the hanging creature and then strokes its coat. The install-free check exercises the hanging phase with a free hand and with a physical toy held. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Stock replay](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs) · [Install-free regression](../../../../tests/oddballz/oddballz-petting-input.test.mjs)

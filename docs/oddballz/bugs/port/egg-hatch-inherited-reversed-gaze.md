# Hatching could retain reversed head tracking

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The script interpreter can reverse the direction of head and eye tracking. The playpen reuses the same script sprite when an egg hatches, so the next creature could inherit the previous visit's reversed tracking.

Native Cat setup clears the reverse-tracking word at `10c0:2480` immediately after clearing animation layers 0–2. The playpen now clears it at the same point. The install-free reload check executes the reverse-tracking opcode in the outgoing visit's script and verifies that the selected egg starts with forward tracking on the same sprite owner. [Cat setup](../../../../web/oddballz/world.js) · [Regression](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)

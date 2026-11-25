# PopScript on an unused slot stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

PopScript's opcode `0x4000003e` on slot -1 or an inactive secondary slot stopped the game in the Salon, where the original returns. It was reported from play; this page gives the fix.

- PopScript `4826c0` opcode `0x4000003e` ignores slot -1 and inactive
  secondary slots, as the original's `4098f0` RET does
  (`native-stack-playback.js`). Before the fix it stopped the game (Salon).

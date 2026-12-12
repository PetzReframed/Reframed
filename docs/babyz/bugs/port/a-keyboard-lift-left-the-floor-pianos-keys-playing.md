# A keyboard lift left the Floor Piano's keys playing

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Enter or Space lifted the Floor Piano while a press played its keys, and the press went on playing them on the lifted piano. This page gives the failure, its cause, the fix and the check that verifies it.

On the Playroom's room page and the house page, a press below the piano's top quarter plays the key under it, and while the press lasts each update plays the key that the hand has moved to. With the piano focused, Enter or Space during such a press lifted the piano through its grabbed frames. The press still played the keys that the hand slid over, with their sounds and without their frames, and its release showed the resting frame on the piano that the keyboard held.

**Cause.** The original has no keyboard lift. The [movable toy module](../../../../web/babyz/intercom.mjs) adds one, and it took a toy whenever the hand held nothing. A press on the keys holds nothing, so the keyboard took the piano while the update that plays the keys kept running. In the original one hand plays the keys and lifts the piano, and `AlpoSprite::RunClicks` gives the piano to the hand only at a new press in its grab rectangle ([the Floor Piano](../../toys.md#the-floor-piano)), so nothing takes a piano whose keys a press plays.

**Fix.** The module counts a press on the keys as a busy hand, so the keyboard takes nothing until the press ends. A press on the keys already could not start while the keyboard held the piano.

**Check.** A test in [`floor-piano.test.mjs`](../../../../tests/babyz/floor-piano.test.mjs) presses a key, presses Enter, slides to the next key and lets go. The piano stays where it lies and shows each key's frame and then its resting frame, and Enter lifts it once the press has ended. Run it with `node --test tests/babyz/floor-piano.test.mjs`.

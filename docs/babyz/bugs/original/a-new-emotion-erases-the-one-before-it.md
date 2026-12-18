# A new emotion erases the one before it

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The original keeps up to 30 emotions of a baby in an ordered list and shows the first one on its face. A new emotion should push the ones it comes before further down, so that they show again once it is over. Instead it replaces the first of them. A happy baby that cries for a moment is not happy again afterwards, and the rest of the time that its happiness had left is lost. This page gives the defect, its evidence and why the port keeps it.

**Defect.** `EmotionManager::AddEmotion` (VA `0x5a2ced`) looks for the first emotion whose priority is not higher than the new one's. That is the place for the new one. A loop before the copy should move every emotion from there on one place down, from the end of the list (`0x5a2f92–0x5a2fc2`). It starts its counter at 29, the list's last place, and counts down, but it goes on only while the counter is below the new one's place (`0x5a2fa7–0x5a2faa`). The place is 29 at most, so the loop ends before its first step. The copy at `0x5a2fd6` then writes the new emotion over the one that was there. The emotions behind that place stay.

**Why the port keeps it.** The pages keep the list as the original does ([the emotions](../../live-drawing.md#the-emotions)). Emotions that came back would change what the baby's face shows after a cry, a tickle or a nap against the original game, and nothing breaks without them. The face goes back to the expression of a baby without an emotion, or to that of the next event.

**Check.** [`emotions.test.mjs`](../../../../tests/babyz/emotions.test.mjs) adds an emotion over another and checks that the first is gone, while one behind it stays. Run it with `node --test tests/babyz/emotions.test.mjs`. With `BABYZ_GAME_DIR` set, the [emotions comparison](../../../../tests/babyz/test_installed_emotions.py) runs the original's `AddEmotion` by itself and finds the same list after each of 1,000 random operations. Run it with `python -m unittest tests.babyz.test_installed_emotions`.

**Limits.** The behaviour was read from the code and seen in the routine run by itself. It was not reproduced in the running original game.

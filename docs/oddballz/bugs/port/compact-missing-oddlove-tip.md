# A missing OddLove partner could interrupt a compact playpen

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The hatchling checks whether its model’s OddLove breed is installed. When the partner is absent, the active creature advances the timer at `10c0:2e99` and posts event 172. Zott’s retail Brain can answer with response 244 when Jester is missing. Local 79 at `1110:2b10` checks the creature’s age, plays action 1024 and requests tip 9115.

The compact playpen can load the creature and its scripts without the TextTips owner. Requesting the missing tip used to stop the game after the action was queued. The action can now finish and the hatchling can continue to approach the hand. The authored replay hatches an age-18 Alder whose model names Birch as its partner, with Birch absent from the tray. [Creature response](../../../../web/oddballz/states.js) · [Authored replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded replay passed through the missing-partner timer, response 244, action 1024 and the creature’s return to play.

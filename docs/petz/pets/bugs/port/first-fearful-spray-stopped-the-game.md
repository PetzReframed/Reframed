# The first fearful spray stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The first spray that made a pet fearful stopped the game, because the fear and shame emotions had no port; Pet `+370` stopped the locomotion state and the environment step the same way. This page gives the failure, its cause and the fix.

**Port fixes made for these branches:** emotion 6 (`EmotionFear`, `535900`)
and emotion 10 (`EmotionShame`, `536170`) had no port, so the first fearful
spray stopped the game at `dispatchPetEmotionBehavior`. Pet `+370`
(`AmIOverlappingWithSprite1`, `4b5fd0`) was routed only for the dig plan; the
locomotion state and the pet update's environment step stopped at it. All
three are native defaults.

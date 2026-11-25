# Two pet slots of watchObject and StalkAttackSprite stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Pet `+364` in watchObject and Pet `+710` in StalkAttackSprite were among the stops that a static sweep and the scene soak found and fixed. This page names the original routines behind the two slots.

- Pet `+364` in watchObject (`550b90`) is IsSpriteAboveHorizon1 `4b5e80`; Pet
  `+710` (StalkAttackSprite phase 56) is ThrowSprite1 `4f5650`.

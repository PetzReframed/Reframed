# A dog's wantAttention plan stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Plan 107 wantAttention, which GoalAffectionToCursor gives a dog, had no route in the port, so a dog given it stopped the game. A static sweep and the scene soak found it; this page gives the plan's phases as the port now runs them, and the plans and states that stay unrouted.

- Plan 107 wantAttention (`56d4f0`, `native-plan-want-attention.js`) was
  unrouted. GoalAffectionToCursor (`536e40`) gives it to a dog (adjective 1 =
  1) on a MapTraitToRange(9, 0, 50) roll. Phase 0 targets the cursor; phase 4
  picks side 64 when the turn angle is below -128 or above 0, otherwise -64;
  phase 8 barks (action 0xc9) up to three times; phase 9 leaves (`+84(0,5)`,
  phase 0) when the cursor is farther than `+3e04`; phase 10 waits; phase 12
  notifies (`+8a8`) and ends. Plans 27, 45, 56, 67, 79, 82, 84 and 87 and
  states 27, 70 and 85 stay unrouted: nothing in normal play selects them.

# A cat's lureMouse goal outside the Family Room stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A cat whose lureMouse goal ran outside the Family Room stopped the game at the goal's first update, because the port's lure-mouse helpers knew only a few rooms' Lair lists. This page gives the failure, its cause and the fix.

- **A cat with the lureMouse goal outside the Family Room.** Pet +934
  (`57fb30`) reads the room's Lair list through +d0 at the first update of
  Plan 49. `native-pet-lure-mouse.js` knew the exe's tables, the Family Room and
  the Editor's room; in every other room the goal's first update stopped the
  game ("Native lure-mouse helpers require
  invokeUnknownNativeLureMouseAreaVirtual"). The goal's filter (`5425c0`) passes
  for a grown cat with Intelligence above 98 (`542716`) and a Cheese (adjective 7 = 7)
  in the room, in the periodic search of context 2 only. Its event-19 arm never passes
  ([Luring a mouse](../../lure-mouse.md)). Cheat Options can set the trait. A dog never passes:
  the filter first requires the pet's species adjective 1 to be 0 (`54266b`:
  `+18c(1)`, `sete al`, `cmp al, bl` with `ebx` 0, `je` to the refusal), and a
  dog's is 1. The later IsCat-or-IsDog test (`5426f2`) removes a pet that
  answers false to both, as the Pig and the Bunny do in the port
  (`native-goal-chase-filter.js`). `tests/petz/test_native_cat_mouse_food.py` pins
  both tests.
  In a browser run of 2,350 updates in the Kitchen with all of that true the
  goal did not start by itself, so the stop was reproduced by giving the goal.
  By the original's rates a start takes thousands of updates
  ([how long it takes](../../lure-mouse.md#how-long-it-takes)).

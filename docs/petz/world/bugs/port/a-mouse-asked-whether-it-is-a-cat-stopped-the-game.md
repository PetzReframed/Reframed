# A Mouse asked whether it is a cat stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A cat that knew the Mouse could ask, in a goal request, whether the Mouse is a cat, and the port had no answer for a MouseSprite, so the question stopped the game. This page gives the failure, its cause, the fix and the checks that verify it.

Found in Node runs (the Family Room, one cat that knows the two
Mice, [Cats eat mice](../../../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default)
on, no player action): the game stopped with "Native goal
candidate filters requires invokeUnknownNativeGoalCandidateOwnerVirtual
(slot0x14, EXE:0x5b7124)", once after 3,960 updates and once after 5,190.

- GoalManager's request (`51c260`) runs every goal descriptor's filter with the
  request's two targets once the pet knows both (DoIKnowOfSprite `5300d0`).
  The cat-fight goal's filter (`5386b0`, `catFight`) asks whether the pet is a
  cat (`+14`) and then whether the request's second target is one.
- MouseSprite (`5b7124`) keeps `4b2670` (`xor al,al; ret`) at `+14` (IsCat)
  and `+18` (IsDog), as the Cursor (`5b64c8`) does: a Mouse answers no to both.
  The port answered them for the utility sprites and the Cursor's IsCat, not
  for the Mouse, so the question stopped the game.
  `web/petz/native-goal-candidate-filters.js` answers 0 for both slots of a
  MouseSprite.
- Nothing on this path reads the option. In the stopped run the request came
  from the cat's own event handling, for event 3 with another sprite first and
  the Mouse second, while the cat was walking. Any cat that knows a Mouse can
  get such an event, so the stop could also be met with Cats eat mice off. A cat
  knows a Mouse only after it has finished investigating one, or from its saved
  relationship rows (see
  [Cats eat mice](../../../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default)).
  With the option off, a 6,000-update run of a cat taught the two Mice made 445
  goal requests and none had a Mouse second, so the stop is rare either way.

Evidence: `tests/petz/native-goal-candidate-filters.test.mjs` (a MouseSprite answers
0 to IsCat and IsDog; a copied table and another slot still stop at the
boundary) and `tests/petz/test_native_cat_mouse_food.py`
(`test_a_mouse_answers_no_to_is_cat_and_is_dog`: both slots of both classes are
`4b2670`, its three bytes, and the one route). Not reproduced on the page.

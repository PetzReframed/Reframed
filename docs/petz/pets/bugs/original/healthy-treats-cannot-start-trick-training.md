# Healthy Treats cannot start trick training

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original trick-training predicate requires a food value of at least 90, which no Healthy treat can have, so Healthy Treats cannot start trick training although the tips say they do. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original tips 436 and 885 say that dogs perform tricks for Healthy Treats,
but every freshly created Healthy treat fails the training predicate.

- **Cause:** Pet `+798` (`500980..5009d0`) requires adjective 11 to be at
  least 90, adjective 2 to differ from 5, and adjective 12 to equal 100.
  Healthy Treat Box's selector-1 properties (`100011e0`, assignments at
  `1000127e..1000128c`) set adjective 11 to `70 + (rand >> 2) % 11`.
  Its entire 70–80 range is therefore rejected.
- **Correction:** the verified Healthy treat class also passes the first
  condition. The other conditions still apply. Both event/goal filtering and
  trick execution use the shared predicate in
  [`native-pet-goal-target-predicate.js`](../../../../../web/petz/native-pet-goal-target-predicate.js),
  also called by
  [`native-pet-tricks.js`](../../../../../web/petz/native-pet-tricks.js).
  The original food values and random draws remain: adjective 11 also affects
  training vocalizations at the separate threshold of 75. Boxes and other
  low-value foods do not gain training eligibility. Save formats are unchanged.
- **Verification:** `tests/petz/test_native_pet_tricks.py` checks the original
  module identity, property body, predicate and both tips.
  `tests/petz/native-sprite-treat-box.test.mjs` covers all eleven original rolls,
  both callers, rejected boxes, other foods, incomplete treats and copied
  class tables. The saved Scottie in
  `tests/petz/native-pet-trick-training-original.test.mjs` fails before the fix at
  pickup, then passes pickup, goal 102, a performed trick, a dropped reward,
  the 30-point learning increase, banner 14 and native save/readback after
  correction. The separate public-page test
  `tests/petz/check_browser_native_healthy_treats.py --runtime worker` also passes
  real Case acquisition, mouse gestures, a performed trick, a dropped reward,
  the 30-point increase and banner 14. Save pets and page reload preserve
  all 120 training rows, with the source pet file unchanged. On the worker runtime the
  compact controller passed plan 102/action 547, row 6 weight 10 to 40,
  banner 14 and full table restoration; on the main runtime, step 4 with
  Plan 102/action 533, row 5 weight 10 to 40, banner 14 and all 120 rows
  preserved after public saving and reload. The browser controller stops
  gestures when training is interrupted; selection probes cannot count as
  performance. All four native cat/dog lessons also pass exact save/readback.
  Controller revisions and evidence limits are recorded in
  [testing](../../../testing/pet-interaction.md#trick-training-with-real-input).

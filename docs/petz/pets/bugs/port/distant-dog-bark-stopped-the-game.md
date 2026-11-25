# The distant dog's bark stopped the game in the Back Yard

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

In the Back Yard, a dog with trait 3 above 75 stopped the game when the DistantDog sound sprite raised event 13, because the port sent the bark goal's trait mapping down chains that do not route it. The long-play soak found it; this page gives the cause, the fix and its test.

- GoalDistantDogBarking's filter (Back Yard.env `100011f0`) calls Pet `+410`
  MapTraitToRange (`4b8b40`) with (3, 0, 100) at `100013d6`, after Pet `+414`
  GetTraitValue2(pet, 3) is above 75. The port sent `+410` down the gift and
  chase filters' slot chains, which do not route it, so a dog with trait 3 above
  75 stopped the game in the Back Yard when the DistantDog sound sprite raised
  event 13. `native-back-yard-behavior.js` maps it through
  `native-trait-mapping.js`, as the sleep filter does.

## Tests

- `tests/petz/native-back-yard-distant-dog-original.test.mjs` (original saved male
  dog in a live world; run with `--test-name-pattern="distant-dog"`).

# Cats eat fish from bowls

Cats eat fish from bowls is an optional port rule, off by default, that lets hungry, very lively cats eat the fish in a Goldfish Bowl. This page describes eligibility, the fish's return and the stored option.

[Documentation](../../README.md) | [Pets](README.md)

## Enabling the rule

Choose **Options > Behavior Options > Catz > Goals > Cats eat fish from bowls**.
The line is marked **(Reframed)** and is independent of
[Cats hunt and eat mice](cats-eat-mice.md). It changes which targets the existing
eating goal accepts, without adding a goal to the registry. Enable all and
Disable all leave the switch unchanged.

A change applies immediately. Cancel restores the choice from when the window
opened, while the title-bar X or Escape keeps it. The stored browser preference
is `petz-port.cats-eat-fish`. It overrides the deployment default
`PETZ_CATS_EAT_FISH=false`, reaches both runtimes as `catsEatFish` and is read
live through `world.nativeCatsEatFish`. Reset Game removes the preference and
Back Up carries it. The availability key is
`menu.options.behavior_options.cats_eat_fish`.
See [deployment settings](../../setup/deployment-settings.md).

## Eating and returning

The cat must satisfy the same maturity and personality requirements as the
mouse-eating rule: it must be a cat, neither newborn nor infant, not paired
with a newborn or mother, and have Liveliness of at least 90. The original
eating goal still decides whether it is hungry enough. Dogs, pigs, bunnies
and cats outside these requirements do not gain the behavior.

The target is the real fish belonging to a Goldfish Bowl. The cat eats at the
bowl, and the fish remains attached to that bowl. Eating hides the fish instead
of deleting it or releasing it as a loose toy. The fish returns after 1,200
native updates, about one minute of active game time. This timer is transient:
recreating the actor during a load resets it, so a remaining delay is not
preserved across reloads.

The bowl retains its [water supply and drinking behavior](../world/toys.md#fish-food-and-goldfish-bowl).
The implementation is in
[native-cat-fish-food.js](../../../web/petz/native-cat-fish-food.js) and the
[Goldfish Bowl module](../../../web/petz/native-goldfish-bowl.js).

## Verification scope

The focused [setting checks](../../../tests/petz/browser-cats-eat-fish-setting.test.mjs)
cover defaults, stored choices, runtime propagation, Reset Game and backup
eligibility. The [Behavior Options checks](../../../tests/petz/browser-behavior-panel.test.mjs)
cover the Catz row, help, immediate changes, Cancel, bulk-toggle exclusion and
deployment visibility. These component checks do not establish browser gameplay
acceptance of an autonomous approach and meal.

The [fish gameplay checks](../../../tests/petz/native-cat-fish-food.test.mjs)
cover eligibility, goal selection, docking, single consumption, hidden-child
drawing, interrupted approaches and return after switching the option off.
They also verify that eating preserves the same fish actor and the bowl's water.

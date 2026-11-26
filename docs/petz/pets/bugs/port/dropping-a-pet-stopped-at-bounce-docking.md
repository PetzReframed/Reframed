# Dropping a pet stopped the game at bounce docking

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Dropping a pet stopped the game in the Snow Scene, because StateDropped's `+954` had no route in the port and the call fell through to BounceDock's failure for an unknown Pet slot. This page gives the failure, its cause, the fix and the checks that verify it.

**Fixed (found on the worker runtime, Snow Scene,
tick 1219).** Dropping a pet stopped the game with "Native bounce docking
requires invokeUnknownNativeBounceDockVirtual." StateDropped's `+954` had no
route. The call fell through State 9, SnagHanging, Pouncing and BounceDock,
which all share the pet-state dispatch chain, to BounceDock's explicit failure
for an unknown Pet slot. The port has the body and its three AlpoSprite
leaf slots. Evidence:

- `tests/petz/test_native_pet_bump_nearby_toys.py` pins the body hash, call order
  and constants, the single call site, every Pet table's `+954`, and the
  three leaf bodies across all 612 classes.
- `tests/petz/native-pet-bump-nearby-toys.test.mjs` checks the filters, the
  native order, the angle, speed and SetUsed arguments, and unwinding on an
  exception.
- `tests/petz/native-pet-bump-nearby-toys-original.test.mjs` runs a real Snow
  Scene: the test male cat is dropped with real right-button input beside the
  Coal Bag, lands on its feet (cat 622, cue 6) and runs `+954`. This failed
  with the reported message before the fix.

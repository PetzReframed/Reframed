# A pet that failed to load could stop startup

When a saved pet could not finish initialising, [roster admission](../../../../../web/petz/native-world-admission-realization.js)
tried to delete the partially constructed actor. Only the B+W Shorthair had a
route to its destructor. A second error stopped the game before admission
could finish handling the first failure.

Admission now calls the [breed destructor](../../../../../web/petz/native-breed-deletion.js)
for a registered breed and the [pet destructor](../../../../../web/petz/native-pet-destruction.js)
for the base pet classes. The game can then transfer the original error and
continue without that actor. A pet whose data cannot load may still be unavailable.

The [admission test](../../../../../tests/petz/native-world-admission.test.mjs)
forces initialisation to fail after attaching the roster record. It checks the
remaining reference, module unload queue, error transfer and memory usage.

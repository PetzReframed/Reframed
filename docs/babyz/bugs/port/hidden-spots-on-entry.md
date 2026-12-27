# A short visit could leave the chicken pox spots unset

Bring a healthy baby out for a second visit wearing only a diaper. Leave before
the first care update, then come back after at least 181 minutes. The house
could skip the original one percent chance of chicken pox. That draw requires
the seventeen spot sizes even when no spots show.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now prepares the
hidden spots as the visit begins. `InitBabySprite` passes level zero through
the same call as any other level. A garment of kind 2 through 20 still blocks
initial setup. Leaving off a shirt allows setup again. No new spot becomes
visible just from starting the visit.

The [generated cases](../../../../tests/babyz/idle-goal.test.mjs) check the
first and second visits, an existing set, a continuing visit and clothing.
The [storage checks](../../../../tests/babyz/babyz-storage.test.mjs) cover
loading a fully hidden set after an absence. The [original checks](../../../../tests/babyz/test_installed_sickness.py)
cover the call on arrival, garment test, visit count and the later draw.

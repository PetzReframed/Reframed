# Putting a bottle away left a baby following it

Offer a Milk Bottle to a baby on the floor. Put the bottle on the tray before the baby reaches it. The baby used to keep walking towards the old position. A healthy baby refusing a Medicine Dropper also ignored a new word as if already drinking.

[Plan 37](../../../../web/babyz/entry-playback.mjs) ends a running step if the target moves into storage. A dropper returned to the Medicine Bottle is hidden. A loose dropper can still be approached. A refusal goes directly to step 36, skipping the instruction at `0x576738` that blocks a new word while the baby drinks.

The [installed game checks](../../../../tests/babyz/test_installed_sickness.py) cover the instruction and the container test at `0x576943`. The [plan tests](../../../../tests/babyz/goal-manager.test.mjs) distinguish a loose dropper from a returned one. The [playback tests](../../../../tests/babyz/idle-goal.test.mjs) offer a word to both a healthy and an ill baby and put a bottle away during the approach.

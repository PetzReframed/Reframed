# Changing the group could wake a baby in the crib

Leave a sleeping baby in the Nursery, visit the Kitchen and add a playmate. The sleeping baby used to enter the Kitchen awake. A guest in the crib could lose its place in the same way.

[Play Together](../../storage.md#play-together) rebuilds the page when the group changes. That used to clear the [crib list](../../sleep.md#the-crib-and-travel) even for babies who kept playing. In Babyz, changing the group and starting a game have different effects. `CheckForAdoptedBabyz` checks the babies already present (`0x60e6ad`, `0x60f476`). The cursor checks the list while the player is away (`0x5dcd0a`). On return, `BabyStateInCrib` takes up the new status (`0x5c8056`, `0x5c81db`).

The [household](../../../../web/babyz/storage-page.mjs) passes each settled baby's crib place to the next page with its care clocks. The [crib](../../../../web/babyz/entry-playback.mjs) checks the place and resumes the current action from its beginning. It keeps the last visible status separate from any change waiting for the player's return. This lets the Intercom keep working while the player is away. An ordinary reload or ZIP restore still starts a fresh visit.

[Crib tests](../../../../tests/babyz/nursery-crib.test.mjs) cover staying asleep and waking while away. [Group tests](../../../../tests/babyz/house-playmates.test.mjs) check that a guest in the crib stays behind. The [house check](../../../../tests/babyz/check_built_house.py) changes the group from the Kitchen with an imported baby asleep in the Nursery.

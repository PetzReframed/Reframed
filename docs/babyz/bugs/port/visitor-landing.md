# Bringing a baby home played the ordinary room entrance

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Choosing **Bring Home** used the normal entry script. A visitor could call for the player, but only once that script had finished.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now follows the pickup with the held pose and glides the baby into the room over 30 updates. Action 20 starts the landing. The greeting and the chance to ask for a pickup start there. Reduced motion goes straight to the floor. A pickup or departure cancels the remaining animation.

The [original state](../../../../tests/babyz/test_installed_goal_manager.py) measures the horizon at x 250, starts body point 17 at 250 pixels left of the room and 50 above that horizon, and ends it 300 pixels inside and 50 below. The stock house brings one visitor back for solo play. The [two hands](pickup-hands.md) follow the returning baby. It uses the unobstructed path. The original height adjustment for a blocked arrival is still missing.

[Generated arrivals](../../../../tests/babyz/idle-goal.test.mjs) check the timing, body point, one greeting and interruptions. The [house check](../../../../tests/babyz/check_built_house.py) watches the carry and landing after a visit through File Manager.

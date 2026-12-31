# A baby sat down again on the way into a room

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [house](../../../../web/babyz/entry-playback.mjs) used the end of the sitting animation at each new door. A baby that had been moving could start from a different height and play several extra transitions before the first stride.

The original `SwitchToNewEnvironment` calls `ResetCharacter`, then moves the existing draw rectangle with `SetDrawPoint` (`0x58e82f`, `0x58e8e7`). The reset clears the queued frames and asks to skip the next automatic transition (`0x58e341–0x58e35b`). The walk to the point inside the room then has no preceding action to align with. Later actions can use transitions again.

Each baby now carries its own last live frame and turn to the next door. The room uses that frame to place the baby and starts a new stride. The interrupted action, layered gestures and any held toy stay out of that stride. The face, clothes and finger positions may change during the move.

[Playback checks](../../../../tests/babyz/idle-goal.test.mjs) interrupt an off-center pose and follow a complete walk in from the left. [Travel checks](../../../../tests/babyz/test_installed_travel.py) read the original reset, transition flag and draw-point calls.

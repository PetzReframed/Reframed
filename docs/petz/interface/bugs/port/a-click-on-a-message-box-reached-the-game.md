# A click on a message box also reached the game

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

A click on Yes or No of a message box also reached the game at that position once the box closed, because the port's box sent nothing when it opened and the game kept its mouse capture. This page gives the failure and its cause; how the box now ends the capture is described in [the neglect page](../../../pets/neglect-and-growing-up.md#neglect-running-away-and-the-neglect-cheats).

Port bug, fixed:
the box sent nothing and delivers only `WM_TIMER` while open, so the game
kept its capture, and the click on Yes or No also reached the game at that
button's position once the box closed (over the large board it closed the
board, over another picture it asked again). See
[the Lost and Found check](../../../testing/adoption-and-pet-files.md#lost-and-found-board).

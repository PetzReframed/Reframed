# Saving over a playscene empties the place of the game window

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Saving over a registered playscene in the original Editor destroys the old room, whose destructor empties the saved place of the game window, and the new room never reads it back. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Editor File > Save Now over a playscene that is already registered removes the
old room from the scene list, deletes it and loads the file as a new room
(`10010b98`..`10010bd9`). The old room's destructor ends in `~DownloadArea`,
which writes the place of the game window (`s_AreaLoc`, `66a0c8`) to the
options and sets its four numbers to zero (`4aff81`..`4affdb`): code meant for
the end of the game. The new room is initialized by `Area::RealInitArea`
(`4ad790`, called at `1000bed7`), which does not read the place back; only
`DownloadArea::RealInitArea` (`4b0060`) and `TransitionArea::RealInitArea`
(`4b1410`) fill an empty place. The next room the player goes to builds the
window's placement from the place (`DownloadArea::MoveMyWindow`, `4b0bb0`), so
it passes an empty rectangle to `SetWindowPlacement`. In the original the place
is measured again whenever the game window gets `WM_WINDOWPOSCHANGED`
(`Area::RealCheckForWindowChanges`, `4aee50`), which hides the defect unless
the player goes to another room first. This is established by reading the
original instructions; what Windows does with the empty rectangle was not
observed in the original game.

In the port no window message follows a save, and its window adapter refuses an
empty rectangle, so the next Go To after such a save stopped the game.
`web/petz/native-editor-save.js` now keeps the four numbers across the old room's
destruction: the place is what the original's next window message would
measure, since the window has not moved. The options still receive the place as
the destructor writes it. The port's own File > Delete... keeps the place in the
same way ([deleting a custom playscene](../../../interface/file-storage.md#deleting-a-custom-playscene)).

`tests/petz/native-editor-save.test.mjs` replaces a registered room whose destructor
empties the place and finds it unchanged when the new room loads and afterwards;
`tests/petz/test_native_custom_scene_area.py` pins the replacement, the destructor's
four writes and the initializer's call. The
[overwrite check](../../../testing/playscene-editor.md#editor-overwriting-a-saved-playscene) saves twice
over a playscene, then goes to the Family Room and to the playscene, with the
place unchanged, on both runtimes.

- *Fixed.* The stop of Go To after File > Delete... also followed the Editor's File > Save Now
  over a stored playscene, on the original's own path (`10010b98`):
  [Editor overwriting a saved playscene](../../../testing/playscene-editor.md#editor-overwriting-a-saved-playscene).

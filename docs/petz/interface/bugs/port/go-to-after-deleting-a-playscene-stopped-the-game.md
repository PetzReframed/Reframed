# Go To after deleting a playscene stopped the game

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

After File > Delete... in the playscene Editor, the next Go To in the same game stopped the game, because the deleted room's destructor empties the window's place and the port did not keep it across the deletion. This page gives the failure and its cause.

Port bug fix: without keeping the window place, the next
Go To after File > Delete... in the same game stopped it with "Browser window
adapter requires positive window rectangle" (reproduced before the fix, and
arriving after it, with an untracked script; the same step
serves Local Files' rename, replace and delete, which
[`check_browser_local_files_playscenes`](../../../testing/playscene-editor.md#playscenes-in-local-files)
follows with a Go To on both runtimes).

- *Fixed.* After the Editor's File > Delete..., the next Go To in the same game
  stopped it ("Browser window adapter requires positive window rectangle"):
  [deleting a custom playscene](../../file-storage.md#deleting-a-custom-playscene).

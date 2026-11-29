# Playpen checks

[Documentation](../../README.md) | [Testing](README.md)

What is checked about the Playpen, the room of Petz 4 that the port brings back: the room and its Go To row, its
wallpaper, and the Playpen Wallpaper group of General Options with its classic scroll bar. The room is described in
[The Playpen](../world/playpen.md).

## The production page

`tests/petz/check_browser_native_playpen.py` runs the production page in headless Edge with real input, in the
default worker runtime. `--runtime main` pins the main-thread runtime.

```powershell
python -m tests.petz.check_browser_native_playpen
python -m tests.petz.check_browser_native_playpen --runtime main
```

With `PETZ_SKIP_PREGAME` and an empty profile the page starts in the Adoption Center. The check goes through these
steps:

1. It presses Go To and chooses the Playpen row (11018), which must be enabled there. The Playpen must become the
   current room, and the stage's tile port must hold the stored wallpaper, "Logo", 170 by 170 pixels.
2. It opens Options > General Options, whose Playpen Wallpaper group must list 61 rows with "Logo" (row 60) chosen.
3. It clicks the scroll bar's left arrow (row 59, Wooden Floor), presses Page Up (row 54, Tie, five rows back), clicks
   the right arrow (row 55, Tiki) and drags the thumb past the bar's left end (row 0, Autumn). After each, Shell
   `+3f4` must hold the row's name without ".bmp", the name under the preview must be that name in lower case with a
   capital first letter, and the tile port must have changed with the first one.
4. It presses Cancel, after which the wallpaper must be "Logo" again, in `+3f4` and in the tile port.
5. It opens the window again, clicks the left arrow and presses Escape (IDOK for this window). The choice, Wooden
   Floor, must be kept, and the stored option "Playpen Wallpaper" must exist.
6. It presses the Case's Go To in the Playpen, where the Playpen row must be disabled, and travels to the Family Room.

No page error may occur. No run of the check is recorded yet.

Not covered on the page: a start in the Playpen, the phone layout of the group and a wallpaper whose file is missing.
A start with no adopted pets goes on to the Adoption Center, so a start in the Playpen needs a pet. The component
tests below cover it.

## Other page checks that see the Playpen

- `tests/petz/check_browser_native_goto.py` expects the Playpen row (11018) after Custom Scenes, before
  www.petz.com ([Scene travel (Go To)](rooms-general.md#scene-travel-go-to)).
- `tests/petz/check_browser_native_options.py` requires the group's preview, scroll bar, name and frame to be shown,
  with 61 rows and the "Logo" row chosen.
- `tests/petz/check_browser_classic_panels.py` requires the same four controls to be shown in the window's layout.

## Component tests and pins

- `tests/petz/native-playpen-area.test.mjs`: the room's construction, slots and window sizes, entry and exit with the
  stage hook, a start in the Playpen (Oberon::Init's `select` with "Playpen" as the saved room), closing in it ("Oberon's
  Area" written as "Playpen"), the world checkpoint's cast, the world boundary and walls, the Go To icon path,
  LoadBackground with a found and a missing wallpaper, and a playscene named Playpen (not loaded at the start, refused
  as a new file in any letter case and in its "Trn" form).
- `tests/petz/browser-world-checkpoint.test.mjs`: the world checkpoint saves a registered Playpen through the base
  Area's Host, under its own name, beside the other rooms.
- `tests/petz/native-general-options.test.mjs`: the rows from `*.bmp` without Logo.bmp, the range, the preview at its
  own size, a scroll stored and applied at once, Cancel, OK's reload and its 8-bit boundary.
- `tests/petz/browser-general-options-extension.test.mjs`: the third column and the footer at the new right edge, with
  the Gameplay group under Playpen Wallpaper and without it.
- `tests/shared/browser-classic-scroll-bar.test.mjs`: the classic scroll bar on a layout double, 124 by 17 pixels with
  the 61 rows' range: its arrows, thumb and track, a thumb's value and the part a point is on, SetScrollInfo's
  clamping, a held arrow repeating after 200 ms and every 50 ms, a thumb drag and a pointer taken far from it, the
  keys, and a disabled bar.
- `tests/petz/native-application-settings-save.test.mjs`: the one write of `+3f4`, "Playpen Wallpaper".
- `tests/petz/native-oberon-pick-area.test.mjs`: the Playpen row above Desktop, disabled in the Playpen, and its
  command.
- `tests/petz/test_native_application_nursery_resources.py`: every wallpaper bitmap is in the start bundle's files.
- `tests/petz/browser-help-content.test.mjs`: the Help's Playpen page is in the book and written for players.
- `tests/petz/test_native_playpen_area.py` pins the original bytes the port follows, in Petz 4 (`PETZ4_GAME_DIR`) and
  Petz 5 (`PETZ_GAME_DIR`). Without the variable its tests skip with a sentence that names it.

# Playpen checks

[Documentation](../../README.md) | [Testing](README.md)

What is checked about the Playpen, the room of Petz 4 that the port brings back: the room and its Go To row, its
wallpaper, the Playpen Wallpaper group of General Options with its classic scroll bar, and its size, which follows the
page. The room is described in [The Playpen](../world/playpen.md).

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
   current room, and the stage's tile port must hold the wallpaper of a game with nothing stored, "Plain", 32 by 32
   pixels (a port deviation: the original starts with "Logo").
2. It opens Options > General Options, whose Playpen Wallpaper group must list 61 rows with "Plain" (row 41) chosen.
3. It clicks the scroll bar's left arrow (row 40, Pink), presses Page Up (row 35, Linoleum Tile, five rows back),
   clicks the right arrow (row 36, Musical Notes), scrolls the mouse wheel down and up over the preview (row 37,
   Newspaper, then back to row 36), scrolls horizontally over the scroll bar (row 37) and drags the thumb past the
   bar's left end (row 0, Autumn). After each, Shell `+3f4` must hold the row's name without ".bmp", the name under
   the preview must be that name in lower case with a capital first letter, and the tile port must have changed with
   the first one.
4. It presses Cancel, after which the wallpaper must be "Plain" again, in `+3f4` and in the tile port.
5. It opens the window again, clicks the left arrow and presses Escape (IDOK for this window). The choice, Pink, must
   be kept, and the stored option "Playpen Wallpaper" must exist.
6. It presses the Case's Go To in the Playpen, where the Playpen row must be disabled, and travels to the Family Room.

No page error may occur. No run of the check is recorded yet.

## The Playpen the size of the page

`tests/petz/check_browser_native_playpen_size.py` runs the production page in headless Edge with real input, in a
1280 by 720 browser window ([a Playpen the size of the page](../world/playpen.md#a-playpen-the-size-of-the-page)).

```powershell
python -m tests.petz.check_browser_native_playpen_size
python -m tests.petz.check_browser_native_playpen_size --runtime main
```

It imports two pets built through the port's code, a female cat and a male dog (`tests/petz/built_pets.py`), and
reloads. In the Family Room it reads the room: the screen, the work area and the client from the Shell, the sizes of
the stage's two drawing surfaces, the game window and its client on the page, the game area's styles and box, and
where the game has its cursor for one page point. Then it goes to the Playpen, lets both pets out of the Case,
unlocks the toys with Cheat Options and drags the Chicken Treat Box out of the Case search to the lower right of the
stage. It resizes the browser window. Each stage is read from the Shell (the screen `+288`, the work area `+29c`, the
client `+2ac`):

| Browser window | Screen | Work area and window | Client | Also required |
| --- | --- | --- | --- | --- |
| 1280 by 720 | 1280 by 768 | 1280 by 746 | 1276 by 696 | The game area is 1280 by 746 with no scale, and the menu bar is the window's whole width. |
| 800 by 600 | 1024 by 768 | 800 by 626 | 796 by 576 | The toy is inside the client at once, and both pets are wholly inside at the pull-back. Otherwise the check fails with each pet's rectangle at the pull-back, and its state, action and whether the hand holds it, read then. |
| 800 by 600 again, eight times | 1024 by 768 | 800 by 626 | 796 by 576 | Each time from 1280 by 720 with both pets carried by the hand near a corner or an edge (top left, top, top right, right, bottom right, bottom, bottom left, left): both pets wholly inside at the pull-back. |
| 1920 by 1080 | 1920 by 1106 | 1920 by 1106 | 1916 by 1056 | |
| 480 by 360 | 1024 by 768 | 560 by 440 | 556 by 390 | The game area is scaled to 480/560. |
| Eight sizes 30 ms apart, then 1280 by 720 | 1280 by 768 | 1280 by 746 | 1276 by 696 | The sizes cross the 1024 by 768 screen both ways, faster than the game's updates apply them. The game must keep running, the toy must be in view, and both pets must be wholly inside at the last pull-back. |

Nothing requires the pets to stay in view afterwards: outside a resize and an entry a pet keeps the original's
boundary and may walk past the edge again ([Pets](../world/playpen.md#a-smaller-playpen)). The check therefore reads
the pets where the game leaves them at the pull-back, before they take a step. It wraps `world.applyNativeStage`,
which the shell timer calls at the start of each update before the world update (`404310`), and records the current
room's pets (their rectangles `+140`) and its client when that call has applied a new stage, right after the resize's
WM_SIZE and its pull-back, and at the first update after a scene change. No pet has moved since the entry then: the
update that changes the scene does nothing else, as the world update returns after the change.

Back at 1280 by 720 it travels to the Family Room, which must be the room it read before the Playpen in every part,
the cursor's place for the same page point included ([leaving the Playpen](../world/playpen.md#leaving-the-playpen)).
A room's client is 1020 by 718: the window is 1024 by 768 with its side borders inside the work area. Then twice more,
each time from the Playpen and back to the Family Room. Each entry into the Playpen brings both pets along from the
Family Room, and the entry's hold must leave them wholly inside the Playpen's client:

- With the menu bar hidden in the Playpen (M), the stage must be 22 rows taller (a 1276 by 718 client). The room after
  it must have the same stage and window, its game area 48 rows up, and once the bar is shown again it must be the room
  read first.
- After a native Close in the Playpen and a reload, the game must start there with the stage applied at the start
  (a 1276 by 696 client), the toy must be where it was before the Close, and the room after it must be the room read
  first. There is no room placement before that start.

After every resize the page's layout must also hold as a fact: the menu bar shown (hidden in the step that hides it)
with its box, the game window's client from the bar's bottom edge (the page's top with the bar hidden) down to the
window's bottom less its 2-pixel border, and the window down to the page's bottom and as wide as the stage. A stage
shown scaled down is checked for the bar only. A stage that stays wrong for more than a second fails at once, with the
bar's box, height, display and switch state and the page's sizes. The carries press only where the game's picture is
under the pointer, not on a page control over it: the Case's gear, which takes a click where the Case's pixels show,
shows or hides the menu bar, and a press meant for a pet that lands on it hides the bar. After the carries the bar
must still be shown.

No page error may occur. Runs in the worker runtime passed every step, the eight carries and shrinks, the quick resizes
and the Close and restart included, while the game still held a pet inside the Playpen's client at every clip and the
check waited up to 20 updates for both pets to be inside after each shrink. The layout facts, the one-second rule and
the press check have not been run yet, and no run reading the pets at the pull-back and at the entries is recorded.

Not covered on the page: a phone and the desktop app's window. The component tests below cover them, Desktop mode
after the Playpen and the stage's entry.

## To do: the drawing cost of a large Playpen

The Playpen is drawn at one game pixel per CSS pixel with no limit, so a large window costs more to draw and to show:
at 2560 by 1300 the client is about four and a half times a room's. No measurement of it is recorded. The measurement
to make: in the Playpen at 1280 by 720, 1920 by 1080 and 2560 by 1300, in both runtimes, the update (`402f30`) time,
the presented frame rate and the frame interval, with two pets and a toy out, as
[the many-pets measurement](pets-together.md#many-pets-out) does for counts of pets (`--measure` of
`tests/petz/check_browser_many_pets.py`). Whether the Playpen needs a limit is decided from it.

Not covered on the page: a start in the Playpen, the phone layout of the group and a wallpaper whose file is missing.
A start with no adopted pets goes on to the Adoption Center, so a start in the Playpen needs a pet. The component
tests below cover it.

## Other page checks that see the Playpen

- `tests/petz/check_browser_native_goto.py` expects the Playpen row (11018) after Custom Scenes, before
  www.petz.com ([Scene travel (Go To)](rooms-general.md#scene-travel-go-to)).
- `tests/petz/check_browser_native_options.py` requires the group's preview, scroll bar, name and frame to be shown,
  with 61 rows and the "Plain" row chosen.
- `tests/petz/check_browser_classic_panels.py` requires the same four controls to be shown in the window's layout.

## Component tests and pins

- `tests/petz/native-playpen-area.test.mjs`: the room's construction, slots and window sizes, entry and exit with the
  stage hook, the entry holding the toys and pets to the stage's client (and only the entry, also when it fails), a start in the
  Playpen (Oberon::Init's `select` with "Playpen" as the saved room), closing in it ("Oberon's
  Area" written as "Playpen"), the world checkpoint's cast, the world boundary and walls, the Go To icon path,
  LoadBackground with a found and a missing wallpaper, and a playscene named Playpen (not loaded at the start in any
  letter case, refused as a new file in any letter case and in its "Trn" form, a longer name loaded).
- `tests/shared/browser-stage-layout.test.mjs`: the stage rule both games share, with Oddballz's results unchanged,
  and the Playpen's: one to one on large pages with no zoom, the 4-pixel width step, the menu bar hidden, Petz 4's
  smallest window and a smaller page scaled down, and a phone's space below or beside the touch bar.
- `tests/petz/browser-native-stage.test.mjs`: the stage service. Entry applies the page's stage at once, the screen
  never below 1024 by 768, resizes asked for between updates applied once at the next, leaving puts the room back,
  Desktop mode and the showcase unchanged, Desktop mode after the Playpen and the Playpen after it, the window's client
  (the stage less its border, caption and menu bar) and a room's 1024 by 768 window with its 1020 by 718 client and its
  placement given back exactly, the shell timer applying before `402f30`, the pull-back of a toy during the resize only
  (and in the Playpen only), the Playpen's toys left where they are by the WM_SIZE of leaving, and the worker runtime's
  message from the page to the game. At a Close, with the game window gone, the Playpen's exit and Desktop mode's touch
  no window. A stage asked for while the window is gone applies nothing and is noted, and the next ask goes to the
  window that is there then, even at the same size, also with the real window platform across the screen's change. A
  pet in the Playpen comes wholly inside the client at the pull-back, from the two rectangles seen outside the lower
  right corner of a 796 by 576 client and from beyond the top left corner. At an ordinary clip afterwards it keeps the
  original's boundary: those two rectangles stay past the edge, and one farther out comes back to the boundary only. A
  pet in another room, with or without the flag, and a toy in the Playpen outside a resize keep the boundary too.
- `tests/petz/browser-playpen-page.test.mjs`: the page at 1280 by 720, 1920 by 1080, 2560 by 1300, a width between
  steps, Petz 4's smallest window and a smaller page, the menu bar hidden, a phone, and the desktop app's entry and
  exit messages with the menu bar's switch. A menu bar seen first with no box and then with its 22 rows, its switch's
  state unchanged, ends the stage without the bar's rows with one more change sent, and a size that differs is asked
  for once, not at every frame.
- `tests/petz/native-shell-startup.test.mjs`: the Plain wallpaper of a game with nothing stored.
- `desktop/src/desktop_fullscreen.rs` (its unit tests): the desktop app's Playpen window rule, the entry size given
  back, a window maximized on entry left alone and a failed step kept for a retry.
- `tests/petz/browser-world-checkpoint.test.mjs`: the world checkpoint saves a registered Playpen through the base
  Area's Host, under its own name, beside the other rooms.
- `tests/petz/native-general-options.test.mjs`: the rows from `*.bmp` without Logo.bmp, the range, the preview at its
  own size, a scroll stored and applied at once, Cancel, OK's reload and its 8-bit boundary.
- `tests/petz/browser-general-options-extension.test.mjs`: Gameplay at the upper left, the Playpen Wallpaper preview in the
  right column, and the footer below the visible controls.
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

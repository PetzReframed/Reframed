# Go To put the home scenes above their separator

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The port's Go To menu listed the home scenes directly under the Adoption Center, with no line between them, because
it inserted the scene rows at fixed places instead of after the template's first separator. This page gives the
failure, its cause, the fix and the tests that cover it.

**Failure.** Petz 5's Go To menu reads Adoption Center, a line, the home scenes, a line, the travel scenes, a line,
then Editor and Custom Scenes. The port's read Adoption Center and the home scenes with no line between them, then a
line, the travel scenes and two lines in a row before Editor, which the page drew as one. Every scene row's command was
one lower than the original's (Back Yard 11101 instead of 11102, Arabia 11502 instead of 11503). The page's regrouping
of the Fantasy Castle and the Haunted Mansion took the rows above the first line for the home group, so it followed
the same wrong order.

**Cause.** `WinMenu::BuildGotoMenu` (`408db0`) walks menu 122's rows by position, ebx from 0. At the first separator
it takes the two insert places from that separator's own position (`408f36`: `lea eax, [ebx + 2]` for the travel rows,
`lea edx, [eax - 1]` for the home rows). Menu 122's first separator is its row 1, so the home rows go from row 2 and
the travel rows from row 3. [`native-goto-menu.js`](../../../../../web/petz/native-goto-menu.js) set the places to 1
and 2 whatever the separator's position.

**Fix.** `native-goto-menu.js` sets them to the separator's position + 1 and + 2. `gotoOrder` in
[`browser-native-popup-platform.js`](../../../../../web/petz/browser-native-popup-platform.js) takes the home group
between the first two separators and moves the Fantasy Castle and the Haunted Mansion into the group after the second.
The scene rows now have the original's commands. No deployment key changes: a scene row's key is its label
(`goto.<label>`), and the template's rows keep their fixed ids (11000, 11003, 11008 and 11018 to 11022).

**Coverage.**
[`test_native_goto_menu_insert_places.py`](../../../../../tests/petz/test_native_goto_menu_insert_places.py) pins the
loop's bytes, its two imports and menu 122's separators (it needs `PETZ_GAME_DIR`).
[`native-goto-menu-order.test.mjs`](../../../../../tests/petz/native-goto-menu-order.test.mjs) builds the menu from
menu 122's rows for the installed catalog, for a catalog that overflows and for one without travel scenes.
`browser-native-popup-platform.test.mjs` and `check_browser_native_goto.py` expect the original order. See
[Scene travel (Go To)](../../../world/scene-travel.md#scene-travel-go-to-1).

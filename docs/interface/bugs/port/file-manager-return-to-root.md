# Returning to My Files could stop the game

[File Manager](../../local-files.md) | [Interface bugs](../../README.md#bugs)

Opening **My Files** from **Petz** or **Breeds** collapsed the folders
in the sidebar. The window then tried to measure a child button it had
just removed. This could also happen when using **Up** or the navigation
history.

The [shared window](../../../../web/shared/browser-local-files-window.js)
keeps the last child button it drew for the selected folder. It uses
that button to scroll the group into view. When the group is closed,
it measures just the selected row.

The [navigation test](../../../../tests/shared/browser-local-files-window.test.mjs)
checks the scroll position of an expanded group and the return to
**My Files** using the sidebar, **Up**, **Back** and **Forward**.

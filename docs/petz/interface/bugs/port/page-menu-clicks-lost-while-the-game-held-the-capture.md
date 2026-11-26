# Page menu clicks were lost while the game held the mouse capture

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

After a right-click popup the game window could keep the mouse capture, and the port gave it the clicks on the page's own menus too, so File > Save Petz saved nothing and File > Close game was lost. This page gives the failure and its cause; the rule that fixed it is in [Page menus while the game holds the mouse capture](../../menus.md#page-menus-while-the-game-holds-the-mouse-capture).

The port gives every mouse event to a window that holds the
capture, as Windows does, and that included clicks on the page's own menus.
The game could take the browser's pointer capture while such a press was
down, so the menu item never saw its click. File > Save Petz then saved
nothing and showed no notice, and File > Close game was lost the same way.

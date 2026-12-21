# The original game ignored the name on a renamed download

The Nursery changed the name in the save header but added `renamed-` to the old filename. The original game reads the filename to set the baby's name (`0x5fe591–0x5fe5a7`), so the two could disagree.

[The rename tool](../../../../web/babyz/save-copy.mjs) now uses the same naming rules as File Manager. Names outside the original filename limits stay intact inside a backup with a safe filename. The download notice explains the difference.

[The browser check](../../../../tests/babyz/check_browser_authored_nursery.py) renames a generated baby, verifies the suggested filename and reads back its header, body and portrait. [The file selection checks](../../../../tests/babyz/nursery-save-copy.test.mjs) also cover longer names and separators.

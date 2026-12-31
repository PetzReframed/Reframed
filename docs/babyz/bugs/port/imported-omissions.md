# Hidden details came back on import

A baby with a hidden brow or hair strand could look different in the house and in a room prepared from the same file. The house used the visibility of the stock appearance for every ball.

The [reader](../../../../web/babyz/save-layout.mjs) now takes a single `[Omissions]` list from matching appearance records. Each ball is listed once. The six stock rows labeled `tooth` also work. An invalid list leaves the stock visibility in place without discarding other settings.

The [house model](../../../../web/babyz/live-models.mjs) applies additional omissions before dressing the baby. It checks visible attachments against the matching hairstyle and parent. An omitted ball keeps its position but drops out of the visible frame bounds and the picking circles. Only added balls lose their head area on omission (`Linez::SetBodyAreaDefaults`, `0x4b89b2`). A list cannot expose the stock hidden anchors or hide the head ball. These are limits of the house importer.

The [generated cases](../../../../tests/babyz/house-appearance.test.mjs) cover a hidden strand, mismatched attachments and invalid lists. The [installation comparison](../../../../tests/babyz/test_installed_adoption.py) hides one brow ball and a strand while changing another strand. It compares the two readers in the port at four angles.

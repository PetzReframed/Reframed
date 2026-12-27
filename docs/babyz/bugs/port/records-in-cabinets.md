# The Kitchen shelves refused records and the player

A disc or Record Player carried to the Kitchen fell through an empty shelf. The [record controls](../../../../web/babyz/records.mjs) only asked the travelling chest to store them.

The [Kitchen cabinets](../../kitchen.md#the-left-and-middle-cabinets) accept both. A mounted disc stays on the player and the music stops. The house keeps each disc's own place, including another copy of the mounted song. An inaccessible shelf releases its contents into the Kitchen on reload.

The [instruction checks](../../../../tests/babyz/test_installed_media.py) cover the flags and storage strips, and the [cabinet checks](../../../../tests/babyz/test_installed_fridge.py) compare the player's shelf frames and the colour models. The [travel tests](../../../../tests/babyz/records.test.mjs) exercise both orders of loading the rooms, backup during pickup, cancellation and recovery when a shelf is occupied, missing or behind an inaccessible door.

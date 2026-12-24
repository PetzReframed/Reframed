# Space in the room could not take a photo

Pressing Space while playing in a room did nothing for the camera. Space could activate the focused camera button, but that button required a free hand. A player holding a baby could miss the picture.

The [house camera](../../../../web/babyz/camera.mjs) now accepts plain Space when the room has keyboard focus. It uses the [same photo choice](../../photos-and-baby-book.md#the-camera-button) as the bar, including the last Take button while the preview is open. It leaves focused toys, text fields and buttons their usual Space action. Holding down Space takes one picture even with Auto Save on.

The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check a shot with a toy in hand, Take Other Babyz Photos before and after closing the preview, keyboard focus and key repeats. The [installed comparison](../../../../tests/babyz/test_installed_media.py) checks the original Space press and release, the timer's photo request and the open dialog's default button command.

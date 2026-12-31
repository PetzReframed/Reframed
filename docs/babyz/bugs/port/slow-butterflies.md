# Butterflies moved slowly and visited too rarely

The Attic, Family Room, Kitchen, Playroom and Back Yard updated [butterflies](../../toys.md#the-flowers-and-the-butterflies) only 14 times a second. Flight was slow and a butterfly in view signalled the baby every four seconds. With room for another butterfly, the expected gap between visits was about 39 minutes.

The [original shell](../../autonomous-play.md#update-timing) requests a frame every 30 ms. `DownloadArea::RunUpdate` calls the sprites through `Area` and `Host` before checking the frame count for a multiple of 14 (`Babyz.exe` VAs `0x689cde`, `0x6863de`, `0x5e3a87`). That check controls when the room can request a visitor. The butterfly itself advances on every active frame. It checks for a chance to signal the baby on multiples of 56 (Flowers RVAs `0x1cfd–0x1d67`).

The [browser](../../../../web/babyz/butterflies.mjs) takes the house frame for all five rooms. A separate 30 ms timer could drift from the baby and the Back Yard. Only a standalone room still needs that timer. At that pace a butterfly can signal the baby every 1.68 seconds and the expected gap between visits is about 16 minutes. The page keeps counting while a room is hidden. Only the visible room moves its visitors and draws for new ones.

The [timer tests](../../../../tests/babyz/butterflies.test.mjs) cover the first visit check, signals, departure, travel between rooms and restoring a standalone page. The [installation comparisons](../../../../tests/babyz/test_installed_room_scenes.py) check the original room and butterfly routines. The estimates assume uninterrupted updates and room for another butterfly. Each visit still depends on a random draw.

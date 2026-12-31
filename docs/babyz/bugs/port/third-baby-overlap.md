# A blocked crawl could change the order of the wrong pair of babies

With three babies playing, one could block a stride while a second playmate was just beyond it. The crawler moved back but used the abandoned position to decide which playmate to draw in front of it.

The [crawl](../../../../web/babyz/entry-playback.mjs) now reads the restored bounds before checking another playmate. The [original routine](../../../../tests/babyz/test_installed_crawl.py) moves back at `0x558631` and reads both rectangles at `0x558b98` and `0x558bde`.

The [three-baby check](../../../../tests/babyz/idle-goal.test.mjs) places the second playmate just outside the restored rectangle, then one pixel inside. Only the overlap changes which pair gets a drawing order.

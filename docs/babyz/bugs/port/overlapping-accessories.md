# A retake could prevent Restore after dressing a baby

Put two accessories on an imported baby, retake the picture and download
the baby. Restore could reject the untouched download if the accessories
overlapped at the same depth.

In play, the last accessory put on can cover an earlier one. An original
save records the clothing slots. Reading them in slot order can put the
other garment on top. The [download](../../../../web/babyz/storage-page.mjs)
now draws the portrait in that same order, before edits can move the slot
offsets. This leaves the current outfit alone. Restore still checks the
portrait against the clothes in the file.

The [retake test](../../../../tests/babyz/babyz-storage.test.mjs)
puts on two overlapping accessories in both orders, checks both portraits
and restores the reverse order after taking both accessories off.

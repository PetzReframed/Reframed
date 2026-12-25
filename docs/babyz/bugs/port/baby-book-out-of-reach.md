# Baby Book controls could fall outside the screen

On a phone the right side of the Baby Book could disappear. The original [window layout](../../../../web/babyz/book-plan.mjs) is 479 by 471 pixels. Close starts at x = 390. A short screen could also hide both page buttons. Dragging the book too far or rotating the screen could leave the top strip out of reach.

The [book window](../../../../web/babyz/book.mjs) fits each dialog to the available space. It translates taps back to the original button rectangles, including where a page overlaps the top of a button. This leaves the photo canvas and saved files at their original size. Dragging stops at the screen edge, and a cancelled touch releases the book. A tap on **Navigation** opens the submenu once. Previously the pointer entering the item opened it and the tap closed it again.

The [window checks](../../../../tests/babyz/babyz-book-window.test.mjs) cover a page turn after rotation, a cancelled drag, touch navigation and a group photo caption. The [authored browser check](../../../../tests/babyz/check_browser_authored_nursery.py) turns to the cover in portrait, opens the page in landscape and checks its saved caption.

# Saved toy locks misplaced the Case slider

Opening the Carrying Case after a restart could show the correct toys with
the slider to the left of its track. The slider and its hit area started at
zero until the first scroll or search.

[Case search](../../../../../web/petz/browser-case-search.js) now computes
the knob position every time it rebuilds the visible list. Saved locks can
filter the first frame before any text or File Manager settings change.
The [inventory checks](../../../../../tests/petz/browser-cheat-inventory.test.mjs)
reload a locked toy and check the first position against the ToyzA track.

# Empty Nursery pet list blocked input

In the Nursery, the [Case picker](../../../../../web/petz/native-case-pet-popup.js)
lists pets with a litter. Both buttons could open an empty menu when the player
had pets but none qualified. With no pets at all, the Case instead requests the
Adoption Center.

The [popup dispatcher](../../../../../web/petz/native-application-popup.js) sets
the shell's menu flag before presentation. With no rows the
[browser popup](../../../../../web/petz/browser-native-popup-platform.js)
returned without creating a panel, so nothing could clear that flag. An empty
custom menu now follows the same cancellation path as Escape, releasing input
and pointer capture before notifying its window.

The [Case picker tests](../../../../../tests/petz/native-case-pet-popup.test.mjs)
cover both buttons, the empty filtered list and the route to adoption.

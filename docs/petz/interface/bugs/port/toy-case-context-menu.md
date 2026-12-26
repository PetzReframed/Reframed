# The browser menu opened over the Toy Case menu

Right-clicking the Case handle opens the game menu on press. On Windows the browser can request its own menu on release. By then the pointer can be over a row of the new popup, which sits outside the room element checked by [client input](../../../../../web/petz/browser-application-client-input.js).

The [game page](../../../../../web/petz/native-application-page.js) and [shared game frame](../../../../../web/shared/browser-game-page.js) cancel the browser menu across the page during event capture. This works while the game worker is busy and still lets the game and port panels receive right-click events.

The [Case browser check](../../../../../tests/petz/check_browser_case_search.py) sends the menu request to a popup row and checks that both buttons can still be hidden and restored.

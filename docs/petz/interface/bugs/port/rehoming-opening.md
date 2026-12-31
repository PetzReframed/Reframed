# Rehome briefly opened a short window

The Adoption Center's house button opened a small window with a loading message
and buttons. When the server and game answered, the list and portrait panel
appeared and the window grew around them. Opening the household list had the
same problem while waiting for the local roster.

[Rehome](../../../../../web/petz/browser-rehoming.js) now creates the list, portrait
panel and controls together. The loading message sits inside the list.
Rows scroll within the available space. A late reply cannot replace a different
window or take focus from a button.

The [dialog tests](../../../../../tests/petz/browser-rehoming.test.mjs) hold the
roster request open, check the controls before it finishes, then check that
the same list fills in place.

On phones the [mobile layout](../../../../../web/shared/browser-mobile-layout.js)
scales the game and fits its dialogs separately. Measuring a replacement
dialog before that step could shift it off screen. Both lists now give the
switch its own row in the sticky footer, even when the list is empty.
The [browser check](../../../../../tests/petz/check_browser_rehoming.py)
switches in both directions by tapping one point.

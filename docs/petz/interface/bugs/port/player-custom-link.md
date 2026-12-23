# A blank custom link blocked both exports without an error

Selecting **Custom site** with an empty address left the pet running in
the preview. **Copy HTML** and **Download for offline play** were disabled
while the field still reported a valid value.

The [generator](../../../../../web/petz/player/generator.js) marks the
address as required only for **Custom site**. A missing or invalid address
shows a message at the field and above the disabled buttons. A valid link
or another link option clears both messages.

The [browser check](../../../../../tests/shared/check_browser_game_chooser.py)
covers missing and malformed addresses, a valid address and switching
to **No link**.

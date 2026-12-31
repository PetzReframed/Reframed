# A seed could stay registered after a Test Pen trial

[AI Asset Editor](../../asset-editor.md)

Ending a trial moves the toy into the Crib for deletion. The Test Pen can look empty at that point. Destroying a seed packet also marks the seed inside it for deletion, but the game has already selected the actors to delete in that pass. A trial with a pet can hide the problem because removing the pet runs another pass.

[Trial cleanup](../../../../../web/petz/browser-asset-trial-cleanup.js) now tracks the toy and its contents before moving them. It finishes pending deletions before releasing the draft files. Removing the seed first would cause the packet to dispense another one.

The [garden test](../../../../../tests/petz/native-back-yard-garden-input.test.mjs) ends trials with an unopened packet and with a planted seed. It checks that a toy in another room survives both. The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) uses the packet alone so a pet cannot intercept the press. It follows the same seed from the opening to the corner of the pen, checks the refill and verifies cleanup as soon as the trial ends.

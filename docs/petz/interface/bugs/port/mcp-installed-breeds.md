# Installed breeds appeared in the MCP catalog

The desktop editor used the same breed list as Pick a Pet. This let a connected client list a custom breed and generate a pet from it even if the player had never opened the breed in the editor. A replacement could have the same filename and catalog number as a built-in breed.

While the Test Pen is open, the [pet editor](../../../../../web/petz/browser-pet-editor-tool.js) checks the current breed providers before listing, generating or previewing a pet. Only built-in providers are available by catalog number. The regular pet editor and Adoption Center keep the full list.

To use a custom breed, supply it as a draft. The [Test Pen](../../../../../web/petz/browser-asset-trial-files.js) checks the supplied files before mounting them and allows their matching breed paths for that trial.

The [catalog tests](../../../../../tests/petz/browser-pet-editor-options.test.mjs) cover replaced files, packs, stale indices and preview access. The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) creates a pet from a draft and inspects the available preview providers during live play.

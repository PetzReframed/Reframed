# Pets moved outside the live Test Pen

[AI Asset Editor](../../asset-editor.md)

When the whole game window fits the preview, its frame and menus leave less space for play. Ordinary Playpen movement also allows pets to cross the visible edge.

The [Test Pen](../../../../../desktop/src/editor-trial.js) displays the running game's 640 × 400 client canvas. The [Playpen trial](../../../../../web/petz/browser-asset-trial.js) centers the pet and applies the stricter resize limits throughout the trial. The [scene helper](../../../../../web/petz/browser-asset-trial-scene.js) restores the usual movement limits when the trial ends.

The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) requests both a preview and a live frame through the editor and checks their dimensions.

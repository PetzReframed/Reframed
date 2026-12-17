# Pets moved outside the live Test Pen

[AI Asset Editor](../../asset-editor.md)

The trial sized the whole game window to the preview, leaving less space inside the frame and menus. Ordinary Playpen movement also allowed pets to cross the visible edge.

The [trial window](../../../../../desktop/src/editor-trial.js) reserves space for the frame outside the visible area and captures the client canvas directly. The [isolated Playpen](../../../../../web/petz/browser-asset-trial.js) starts the pet in the center of that client and retains the Playpen's stricter movement limits for the duration of the trial.

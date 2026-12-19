# Switching drafts moved the file list

Opening a toy or pet added rows above the list in the [AI Asset Editor](../../asset-editor.md).
Switching to a folder without a preview removed them again. A second click could land on another file.

The [sidebar](../../../../../desktop/src/asset-editor.js) keeps two rows of Test Pen buttons.
Unavailable actions stay disabled. The recording selector uses the zoom row when a sound is selected.
Long messages scroll inside the status box. Expanding Breeds scrolls inside the folder pane.

The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) compares the positions and sizes
of the toolbar, folders, list and footer when switching between a toy trial and its Case picture, and when
opening a pet from an empty pen.

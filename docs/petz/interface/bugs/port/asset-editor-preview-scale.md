# Rotate View enlarged the pet when the window grew

The editor fitted a pet to a 234-pixel square inside the 640 × 400 MCP picture.
The window enlarged the whole picture again. A single outline pixel could
cover several screen pixels on a large monitor.

[Rotate View](../../../../../desktop/src/asset-editor.js) draws a single
centered pet at game scale using the [pet editor's renderer](../../../../../desktop/src/editor-pets.js).
The canvas follows the space beside the controls. Resizing changes the margins.
Zoom magnifies the selected pose in whole steps and resets when a new draft opens.
Explicit placements and multiple layers keep the MCP composition. The client
receives the same 640 × 400 picture at every local zoom level.

The [browser check](../../../../../tests/petz/check_browser_asset_editor.py)
compares the pet's pixels across window sizes, checks double size and a return to
100%, then rotates the pet and tests a blink.

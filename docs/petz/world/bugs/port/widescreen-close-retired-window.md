# Exiting a widescreen room tried to resize a destroyed window

Confirmed Exit destroyed the main game window before widescreen disposal restored the room's original dimensions. Disposal then tried to read the retired window's border insets and rebuild its display surfaces, stopping shutdown before native resource cleanup completed.

[Widescreen disposal](../../../../../web/petz/native-wide-room.js) now restores room geometry and releases the extended backdrop without resizing the window or rebuilding its display. Normal room transitions still resize and redraw. Native application cleanup retains responsibility for the renderer's surfaces.

The [stage regression](../../../../../tests/petz/native-wide-room-stage.test.mjs) installs a wide backdrop, retires the resize boundary, then verifies disposal restores regions, releases allocations and leaves renderer surfaces for their native owner. Repeated disposal does not allocate or free anything further. Packaged-browser Close checks verify the full shutdown path separately.

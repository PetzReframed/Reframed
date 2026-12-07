# Colour swatches shifted between rows

The Paint Can and Coal Bag chooser placed each swatch immediately after its label.
Two-digit colour numbers therefore shifted their swatches to the right.

The shared [popup layout](../../../../../web/petz/browser-native-popup-look.js)
places each label and swatch at opposite ends of a common-width flex row. The
[swatch](../../../../../web/petz/browser-native-popup-platform.js) retains its
original width and ten palette shades. Desktop and small-screen rows use the
same alignment while keeping their respective text sizes and row heights.

The popup component checks pass. An isolated browser rendering check measured
matching left and right swatch edges across all eighteen rows at desktop and
small-screen sizes, including a return to desktop size. It also checked vertical
centering and colour command selection. This did not load a game simulation.

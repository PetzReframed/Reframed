# Popups clipped by the visible room

Colour selectors and Go To menus could extend below the window or into the
hidden sides of a cropped room. Their native placement used the full workspace
dimensions. The wide-room and desktop layout branches returned before the
phone layout's popup fitting.

The [page layout](../../../../../web/shared/browser-mobile-layout.js) now fits
each rendered popup and submenu to the intersection of the game viewport and
the visible browser window after arranging the room. It accounts for scaling,
cropping and the menu frame. Lists taller than that space scroll without
shrinking their rows, and retain their scroll position when the window changes.
The [popup look](../../../../../web/petz/browser-native-popup-look.js) signals
completed row layout so the page also fits menus measured asynchronously by
the worker and menus enlarged by a pet portrait.

[Layout component tests](../../../../../tests/petz/browser-mobile-layout-arrange.test.mjs)
cover both cropped edges, long lists, submenus, scaling, resizing and delayed
worker layout. Popup appearance and keyboard tests cover existing row and
command behavior. These checks do not establish browser gameplay acceptance.

# Options panels outside the visible game area

Behavior Options could extend beyond a short browser window, hiding its caption or bottom controls. Cheat Options could also move partly offscreen when a taller tab replaced a shorter one after the window had been dragged near an edge.

The panels were centered inside the logical game area and kept their dragged position as a CSS translation. Their size limit referred to that area, which can be taller than the visible browser window. Later content or viewport changes did not adjust the translation.

The [shared options-panel frame](../../../../../web/shared/browser-options-panels.js) bounds the panel within the intersection of its overlay, the visible game view and the browser viewport. Content that exceeds the available height scrolls inside the window while its caption stays accessible. A panel already inside the bounds keeps its position. Content and viewport size changes trigger another fit, and closing the panel removes its observers and listeners.

## Checks

[Panel bounds regressions](../../../../../tests/shared/browser-options-panel-bounds.test.mjs) exercise content growth near the edges, a viewport smaller than the logical game area, scaled coordinates, dragging, scrolling and cleanup. Related checks cover the [size grip](../../../../../tests/shared/browser-window-resize.test.mjs), [mobile layout](../../../../../tests/petz/browser-mobile-layout.test.mjs) and [options panels](../../../../../tests/petz/browser-options-panels.test.mjs). These focused component checks pass. Full browser gameplay acceptance is not recorded.

# Hidden pose SVG definitions left an empty bar below the room

[`pose_preview.py`](../../../../tools/babyz/pose_preview.py) appends zero-by-zero `<svg width="0" height="0" aria-hidden="true">` definition blocks inside `#babyz-house` so live poses and furniture sprites can reference shared `<defs>` elements. Because inline `<svg>` elements participate in line-box layout, the browser reserved an unused strip of background below `.room-viewport`.

[`nursery_browser.py`](../../../../tools/babyz/nursery_browser.py) now positions `svg[width="0"][height="0"]` absolutely with zero width, zero height and hidden overflow. Taking those definition blocks out of normal flow removes the lower strip while keeping the SVG definitions available for `<use>` rendering and bounding-box measurement.

[`test_house_travel.py`](../../../../tests/babyz/test_house_travel.py) checks the stylesheet rule, and [`check_built_house.py`](../../../../tests/babyz/check_built_house.py) checks in Chromium that `#babyz-house` ends flush with `.room-viewport`.

# The corner button bar stayed in its starting corner on hosted pages

[`hosted_nursery.py`](../../../../tools/babyz/hosted_nursery.py) extracts static inline `style` attributes from prepared room and house pages into external `[data-nursery-style]` rules so [`server.py`](../../../../server/shared/server.py) can serve the house under `Content-Security-Policy: style-src 'self'`. [`house-travel.mjs`](../../../../web/babyz/house-travel.mjs) moved `.house-bar` and its buttons by calling `setAttribute("style", ...)`. Under that content security policy the browser blocked the inline style attribute updates while allowing the corner sprite image change, leaving the right-corner bar art stuck in the lower-left corner.

[`house-travel.mjs`](../../../../web/babyz/house-travel.mjs) now updates `left`, `top`, `width` and `height` through CSSOM `element.style` and removes `data-nursery-style` from moved bar controls so placement updates succeed without inline style attributes.

[`house-travel.test.mjs`](../../../../tests/babyz/house-travel.test.mjs) checks CSSOM coordinate updates and `data-nursery-style` removal across corner drags, and [`check_built_house.py`](../../../../tests/babyz/check_built_house.py) moves the bar across the corners on a hosted house served with the production content security policy.

# Game chooser tests

[Documentation](../README.md) | [Testing](README.md)

What is verified about the [game chooser](../interface/page-and-windows.md#the-game-chooser)
(`PETZ_GAME_CHOOSER`, on by default, and `BABYZ_ENABLED`, on by default) across
Petz Reframed, Oddballz Reframed and Babyz Reframed: server routing, card layout
and accessibility, Welcome page **Games** links, and cross-game browser storage
isolation. Oddballz page and playpen checks are in
[Oddballz chooser and page checks](../oddballz/testing/page-and-chooser.md); Babyz
house and chooser checks are in [Babyz assets](../babyz/assets.md#offer-the-house-in-the-game-chooser)
and [Babyz testing](../babyz/testing/README.md).

## Unit tests

| Command | Needs |
| --- | --- |
| `python -m unittest tests.shared.test_game_chooser` | `web/` only |
| `node --test tests/shared/game-chooser.test.mjs` | `web/` only |
| `node --test tests/petz/browser-intro-pages.test.mjs` | `web/` only |

All three run in the asset-free source job of [game-build.yml](../../.github/workflows/game-build.yml).

- **`tests.shared.test_game_chooser`** starts five server forms over `web/` with
  stand-in assets: the development server, the development server with a prepared
  runtime, the production server, the production server with a prepared runtime,
  and the production server with a synthetic versioned release.
  - With `PETZ_GAME_CHOOSER=false`: `/games/`, `/oddballz/`, `/babyz/`, their
    sub-resources, `/api/oddballz/bundle/*` and near misses (`/petz5/`, `/games`,
    `/chooser.html`) return the same `404` status, headers and body as an unknown
    route (also with `Accept-Encoding` and `If-None-Match`); `/`, `/index.html`
    and `/petz` redirect to `/petz/` with the original query; `/tools/petz-player/`
    stays reachable; `/api/runtime-config` omits `gameChooser` and
    `oddballzMaxCreatures`.
  - With `PETZ_GAME_CHOOSER=true` (default): `/` redirects to `/games/`; `/games`,
    `/oddballz` and (with Babyz active) `/babyz` redirect to their slash-terminated
    routes; `PETZ_PUBLIC_URL` rewrites `og:url` and preview image URLs on `/petz/`,
    `/games/` and `/oddballz/`; every file under `web/games/` and `web/oddballz/`
    is served with cross-origin isolation headers, Content-Security-Policy and its
    caching rule; `/api/oddballz/bundle/` serves only its manifest and
    content-addressed `.bin` files.
  - For Babyz: when the stock house is active (`BABYZ_ENABLED=true` or
    `BABYZ_HOUSE_DIR`), the chooser card renders a live **Play in browser** link
    to `/babyz/` and desktop download links for Windows, macOS and Linux. When
    `BABYZ_ENABLED=false` without a mounted house, `/babyz/` returns 404 and the
    chooser shows the static greyed **Coming soon** card (`id="babyz-soon"`,
    `aria-disabled="true"`).
  - Also checks setting validation, `.env.example`, route-table discovery from
    `web/` folders, and that no legacy `web/chooser.*` files remain.
- **`tests/shared/game-chooser.test.mjs`** inspects `web/games/index.html`,
  `web/games/chooser.css` and the active Babyz card from `server/shared/babyz_house.py`:
  the Petz Reframed, Oddballz Reframed and active Babyz Reframed tiles with their
  browser play and desktop download links, the static fallback Babyz card
  (`aria-disabled="true"`, Coming soon label, no link or download), the **Tools**
  links to Petz Player and Image Maker (including Image Maker's Windows, macOS and
  Linux desktop download links), three-column desktop and stacked mobile layout,
  named navigation list, focus ring, no external requests or inline styles/scripts,
  catalog-backed labels, link-preview metadata, the performance notice shown only
  for desktop Firefox and Safari (excluding Chromium-based browsers, iOS/iPadOS
  and mobile/tablet browsers), and query forwarding to the
  Petz Reframed link only.
- **`tests/petz/browser-intro-pages.test.mjs`** verifies the Welcome page's
  **Games** button: present only when `gameChooser: true`, linking to `/games/` in
  the same tab with the other buttons' style; omitted when the key is absent.

## Every answer before and after

Two one-time comparisons were made when the chooser was added and when it moved to `/games/`.
Each requested every route in the table and about fifty additional addresses across
seven server forms (the five forms of `tests.shared.test_game_chooser` plus the
development and production servers with `PETZ_PUBLIC_URL`), comparing status,
headers (excluding `Date` and `Server`), body length and SHA-256 (with the
build ID in `/api/runtime-config` masked).

| Setting off: before and after | Rows | Identical | A file of `web/` edited between the two runs | Different |
| --- | ---: | ---: | ---: | --- |
| the chooser added | 9,442 | 9,423 | 10 | 9: `/shared/browser-i18n.js` |
| the chooser moved to `/games/`, the Games button and the playpen | 9,520 | 9,456 | 55 | 9: `/shared/browser-i18n.js` |

Only `/shared/browser-i18n.js` (the materialized catalog module) differed;
`/api/runtime-config` stayed byte for byte identical, and chooser/Oddballz
addresses returned the same 404 as unknown routes. Ongoing regression coverage
lives in `tests.shared.test_game_chooser` and `tests/petz/browser-intro-pages.test.mjs`.

## Browser checks

- **`python -m tests.shared.check_browser_game_chooser [--runtime main] [--server production] [--out DIR]`**
  runs against desktop (1280 by 800) and phone (390 by 844, touch) viewports
  across chooser-on (with and without an Oddballz bundle) and chooser-off
  servers. It checks card layout, icons, keyboard focus order, cross-origin
  isolation, CSP cleanliness, query forwarding (`/games/?runtime=main&assets=all`
  to `/petz/?runtime=main&assets=all`), Oddballz startup and storage isolation
  against Petz 5, and independent resets of each game's storage.
- **`python -m tests.shared.check_browser_cross_game_storage`** (run in the
  asset-free Chromium browser job) follows `/games/` and a legacy Petz bookmark on
  one origin, imports an authored pet in Petz and keeps an Oddballz profile on the
  same origin, and confirms each game's reset leaves the other game's storage
  intact.
- **`python -m tests.petz.check_browser_intro_next [--runtime main] --chooser on|off`**
  verifies the Petz Welcome page's **Games** button on desktop and phone sizes
  when the chooser is on, and its absence when off.
- **Container image checks** in [game-container.yml](../../.github/workflows/game-container.yml)
  verify `/games/`, `/oddballz/` and `/babyz/` with `PETZ_GAME_CHOOSER=true`
  (both `BABYZ_ENABLED=true` and `BABYZ_ENABLED=false`, confirming `id="babyz-soon"`
  and 404 on `/babyz/` when disabled) and with `PETZ_GAME_CHOOSER=false`
  (confirming 404 on `/games/`, `/oddballz/`, `/babyz` and `/babyz/`).

Not verified by these checks: deployments behind an external reverse proxy or CDN,
or physical phone browsers.

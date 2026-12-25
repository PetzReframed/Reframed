# Widescreen rooms stayed in Classic size after a server update

[Documentation](../../../../README.md) | [World](../../README.md) | [Extended rooms](../../extended-rooms.md)

## Failure

In an already open browser tab, entering a widescreen playroom or switching its day, night or rain backdrop during a server update or restart could drop the room into Classic size even though **Widescreen playrooms** remained enabled. The room stayed in Classic size after the server returned until the player toggled **Widescreen playrooms** off and back on.

## Cause

Widescreen room backdrops and fixtures under `/content/images/wide-*.jxl` are served with `Cache-Control: no-store`, so each room entry or lighting change fetches them from the server. During a container swap, the reverse proxy can return a transient `502`, `503` or `504` response or reset the connection, and decoding can also hit the same transient error if an idle JPEG XL codec worker was restarted or the main thread fell back to fetching `jxl_dec.wasm`.

In [browser-wide-room.js](../../../../../web/petz/browser-wide-room.js), `load()` made one attempt with no retries. Any failure fell back to Classic through `install(key, null, version)`, hid the wide layout and left `requested` set to the current room key with no automatic recovery. Toggling **Widescreen playrooms** off cleared `requested` and toggling it back on triggered a fresh `load()`.

## Fix

- [browser-picture-jxl.js](../../../../../web/shared/browser-picture-jxl.js) attaches the HTTP status code to failed WebAssembly codec fetches so transient server errors can be distinguished from permanent failures.
- [browser-wide-room.js](../../../../../web/petz/browser-wide-room.js) retries transient failures (`408`, `429`, `5xx` or network `TypeError`) in flight (`250 ms`, `750 ms`, `2 s`, `5 s`) before falling back to Classic. If a longer outage exhausts in-flight retries, it falls back cleanly to Classic and schedules background recovery attempts (`5 s`, `10 s`, `15 s`, `30 s`) that also wake on browser `online` events and when [native-application-page.js](../../../../../web/petz/native-application-page.js) observes a successful `/api/version` response. Leaving the room, starting a transition, switching to phone native mode or disabling widescreen cancels pending recovery. Permanent failures (`404`, invalid dimensions or corrupt artwork) still fall back immediately with no retries.
- [browser-restored-room-set.js](../../../../../web/petz/browser-restored-room-set.js) uses the same in-flight transient retry schedule so reloading during a brief container restart does not drop restored rooms to Classic.

## Verification

- Component tests in [browser-wide-room.test.mjs](../../../../../tests/petz/browser-wide-room.test.mjs) cover in-flight `503` retry without Classic fallback, sustained `502` fallback followed by automatic widescreen recovery without toggling the preference, cancellation on room transition or setting change, and immediate non-retry fallback on `404`.
- Component tests in [restored-room-set.test.mjs](../../../../../tests/petz/restored-room-set.test.mjs) cover `503` retry and immediate `404` rejection.
- Real Docker container replacement and live browser gameplay acceptance remain unrun locally and are not established by these component tests alone.
